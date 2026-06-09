"""Seed Postgres from the legacy database.json (issue #2 / ADR-0012).

Maps the document store onto the relational domain (ADR-0010 naming):
  users    -> users (argon2-hashed passwords; roles student->learner, teacher->educator)
  course   -> courses (discipline) + learning_paths (1:1) + objectives + summary_topics
              + blocks (content_items) + slides (+ quizzes/questions/alternatives)
  progress -> classes (one per path) + enrollments + enrollment_progress

Run inside the api container:
  docker compose exec api python scripts/seed_from_json.py
Idempotent: truncates the relevant tables first.
"""
import json
import os
from datetime import datetime, timezone

import psycopg
from argon2 import PasswordHasher

JSON_PATH = os.getenv("SEED_JSON", "/app/seed/database.json")
DB_URL = os.getenv("DATABASE_URL", "").replace("postgresql+psycopg://", "postgresql://")

ROLE_MAP = {"admin": "admin", "student": "learner", "teacher": "educator"}
STAGE_MAP = {
    "problema": "problematizacao", "objetivos": "objetivos",
    "quiz_diagnostico": "quiz_diagnostico", "conteudo": "conteudo",
    "resumo": "block_recap", "quiz_avaliativo": "quiz_avaliativo", "quiz_aval": "quiz_avaliativo",
}
QUIZ_KIND = {"quiz_diagnostico": "diagnostic", "quiz_avaliativo": "evaluative", "quiz_aval": "evaluative"}
ph = PasswordHasher()

TABLES = [
    "attempt_cluster_assignments", "approach_clusters", "clustering_runs", "approach_affinity",
    "learner_alerts", "attempts", "block_run_states", "block_profiles", "enrollment_progress",
    "enrollments", "classes", "alternatives", "questions", "quizzes", "slide_images", "slides",
    "blocks", "summary_topics", "objectives_specific", "objectives_general", "learning_paths",
    "sources", "courses", "images", "user_image_prefs", "user_api_keys", "users",
]


def main():
    data = json.load(open(JSON_PATH, encoding="utf-8"))
    users, courses, progress = data.get("users", {}), data.get("courses", {}), data.get("progress", {})

    with psycopg.connect(DB_URL) as conn:
        cur = conn.cursor()
        cur.execute("TRUNCATE %s RESTART IDENTITY CASCADE" % ", ".join(TABLES))

        # --- users ---
        uid_map = {}
        for old_id, u in users.items():
            role = ROLE_MAP.get(u.get("role", "student"), "learner")
            cur.execute(
                "INSERT INTO users (username, email, password_hash, role) VALUES (%s,%s,%s,%s) RETURNING id",
                (u.get("username", "user"), u.get("email", f"{old_id}@seed.local"),
                 ph.hash(str(u.get("password", "changeme"))), role),
            )
            uid_map[str(old_id)] = cur.fetchone()[0]
        fallback_owner = next(iter(uid_map.values()), None)

        path_by_key = {}            # course_external_key -> learning_path id
        class_by_path = {}          # path id -> class id
        n_blocks = n_slides = n_quizzes = 0

        # --- courses -> course + path + objectives + topics + blocks + slides ---
        for key, c in courses.items():
            owner = uid_map.get(str(c.get("created_by")), fallback_owner)
            cur.execute(
                "INSERT INTO courses (external_key, title, description, icon, created_by) VALUES (%s,%s,%s,%s,%s) RETURNING id",
                (key, c.get("title", key), c.get("description"), c.get("icon"), owner),
            )
            course_id = cur.fetchone()[0]
            cur.execute(
                "INSERT INTO learning_paths (course_id, title, description) VALUES (%s,%s,%s) RETURNING id",
                (course_id, c.get("title", key), c.get("description")),
            )
            path_id = cur.fetchone()[0]
            path_by_key[key] = path_id

            steps = c.get("steps", {}) or {}
            obj = steps.get("objectives", {}) or {}
            if obj.get("general"):
                cur.execute("INSERT INTO objectives_general (learning_path_id, body) VALUES (%s,%s)", (path_id, obj["general"]))
            for i, s in enumerate(obj.get("specific", []) or []):
                cur.execute("INSERT INTO objectives_specific (learning_path_id, sort_order, body) VALUES (%s,%s,%s)",
                            (path_id, i, s.get("text", "")))
            for tpc in (steps.get("syllabus", {}) or {}).get("topics", []) or []:
                cur.execute("INSERT INTO summary_topics (learning_path_id, sort_order, title, depth) VALUES (%s,%s,%s,%s)",
                            (path_id, tpc.get("id", 0), tpc.get("title", ""), tpc.get("depth", 3)))

            for bi, item in enumerate((steps.get("content", {}) or {}).get("content_items", []) or []):
                cur.execute(
                    "INSERT INTO blocks (learning_path_id, sort_order, title, description) VALUES (%s,%s,%s,%s) RETURNING id",
                    (path_id, bi, item.get("title", f"Bloco {bi+1}"), item.get("description")),
                )
                block_id = cur.fetchone()[0]
                n_blocks += 1
                for si, sl in enumerate(item.get("slides", []) or []):
                    tipo = sl.get("tipo", "conteudo")
                    stage = STAGE_MAP.get(tipo, "conteudo")
                    body = sl.get("paragrafo") or sl.get("conteudo")
                    bullets = sl.get("objetivos")
                    cur.execute(
                        "INSERT INTO slides (block_id, sort_order, stage_type, title, body, bullets) VALUES (%s,%s,%s,%s,%s,%s) RETURNING id",
                        (block_id, si, stage, sl.get("titulo"), body,
                         json.dumps(bullets) if bullets is not None else None),
                    )
                    slide_id = cur.fetchone()[0]
                    n_slides += 1
                    if tipo in QUIZ_KIND:
                        cur.execute("INSERT INTO quizzes (slide_id, kind) VALUES (%s,%s) RETURNING id", (slide_id, QUIZ_KIND[tipo]))
                        quiz_id = cur.fetchone()[0]
                        n_quizzes += 1
                        for qi, q in enumerate(sl.get("perguntas", []) or []):
                            cur.execute(
                                "INSERT INTO questions (quiz_id, sort_order, body, answer_index) VALUES (%s,%s,%s,%s) RETURNING id",
                                (quiz_id, qi, q.get("pergunta", ""), int(q.get("resposta", 0) or 0)),
                            )
                            qid = cur.fetchone()[0]
                            for ai, alt in enumerate(q.get("alternativas", []) or []):
                                cur.execute("INSERT INTO alternatives (question_id, position, body) VALUES (%s,%s,%s)", (qid, ai, alt))

        # --- progress -> classes + enrollments + enrollment_progress ---
        n_enroll = 0
        for old_uid, by_course in progress.items():
            learner_id = uid_map.get(str(old_uid))
            if learner_id is None:
                continue
            for key, p in (by_course or {}).items():
                path_id = path_by_key.get(key)
                if path_id is None:
                    continue
                class_id = class_by_path.get(path_id)
                if class_id is None:
                    cur.execute(
                        "INSERT INTO classes (learning_path_id, title, created_by) VALUES (%s,%s,%s) RETURNING id",
                        (path_id, courses[key].get("title", key) + " · Turma", uid_map.get(str(courses[key].get("created_by")), fallback_owner)),
                    )
                    class_id = cur.fetchone()[0]
                    class_by_path[path_id] = class_id
                cur.execute("INSERT INTO enrollments (class_id, learner_id) VALUES (%s,%s) ON CONFLICT DO NOTHING RETURNING id", (class_id, learner_id))
                row = cur.fetchone()
                if row:
                    n_enroll += 1
                    last = p.get("lastAccessed")
                    ts = datetime.fromtimestamp(last, tz=timezone.utc) if isinstance(last, (int, float)) else None
                    cur.execute("INSERT INTO enrollment_progress (enrollment_id, last_accessed) VALUES (%s,%s)", (row[0], ts))

        conn.commit()
        # verify
        cur.execute("SELECT (SELECT count(*) FROM users),(SELECT count(*) FROM courses),(SELECT count(*) FROM learning_paths),(SELECT count(*) FROM classes),(SELECT count(*) FROM enrollments)")
        nu, nc, npth, ncl, nen = cur.fetchone()
        print(f"Seed OK: users={nu} (json {len(users)}), courses={nc} (json {len(courses)}), "
              f"paths={npth}, blocks={n_blocks}, slides={n_slides}, quizzes={n_quizzes}, "
              f"classes={ncl}, enrollments={nen}")


if __name__ == "__main__":
    main()
