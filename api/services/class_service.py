"""Class access codes (Kahoot-like) + join-by-code. A published Trail needs a Class with
a short code; learners type the code to enroll. Codes avoid ambiguous chars (no O/0/I/1)."""
import secrets

from sqlalchemy import text

from services.db import engine

_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no O/0/I/1


def _gen_code(n: int = 6) -> str:
    return "".join(secrets.choice(_ALPHABET) for _ in range(n))


def ensure_class_with_code(path_id: int, educator_id: int) -> dict:
    """Get (or create) a Class for this Path and make sure it has a unique access code.
    Returns {class_id, access_code, path_title}. Idempotent."""
    with engine.begin() as c:
        path = c.execute(text("SELECT title FROM learning_paths WHERE id=:p"), {"p": path_id}).mappings().first()
        cls = c.execute(text(
            "SELECT id, access_code FROM classes WHERE learning_path_id=:p ORDER BY id LIMIT 1"),
            {"p": path_id}).mappings().first()
        if not cls:
            class_id = c.execute(text(
                "INSERT INTO classes (learning_path_id, title, created_by) VALUES (:p,:t,:u) RETURNING id"),
                {"p": path_id, "t": f"{path['title']} · Turma", "u": educator_id}).scalar()
            code = None
        else:
            class_id, code = cls["id"], cls["access_code"]
        if not code:
            for _ in range(10):
                cand = _gen_code()
                if not c.execute(text("SELECT 1 FROM classes WHERE access_code=:c"), {"c": cand}).scalar():
                    c.execute(text("UPDATE classes SET access_code=:c WHERE id=:id"), {"c": cand, "id": class_id})
                    code = cand
                    break
        return {"class_id": class_id, "access_code": code, "path_title": path["title"]}


def get_share_info(path_id: int) -> dict:
    """Access code + path title for the share UI (creates nothing)."""
    with engine.connect() as c:
        row = c.execute(text(
            """SELECT lp.title AS path_title, cl.access_code
               FROM learning_paths lp
               LEFT JOIN classes cl ON cl.learning_path_id = lp.id
               WHERE lp.id=:p ORDER BY cl.id LIMIT 1"""), {"p": path_id}).mappings().first()
        if not row:
            return None
        return {"path_id": path_id, "path_title": row["path_title"], "access_code": row["access_code"]}


def join_by_code(learner_id: int, code: str) -> dict:
    """Enroll a learner into the class with this code (idempotent). Returns the enrollment
    + path, or {error} if the code is unknown."""
    code = (code or "").strip().upper()
    if not code:
        return {"error": "Informe um código."}
    with engine.begin() as c:
        cls = c.execute(text(
            """SELECT cl.id AS class_id, cl.learning_path_id AS path_id, lp.title, lp.status
               FROM classes cl JOIN learning_paths lp ON lp.id = cl.learning_path_id
               WHERE cl.access_code=:c"""), {"c": code}).mappings().first()
        if not cls:
            return {"error": "Código inválido. Verifique com seu professor."}
        if cls["status"] == "archived":
            return {"error": "Esta trilha foi arquivada e não aceita novas entradas."}
        enr = c.execute(text(
            "SELECT id FROM enrollments WHERE class_id=:c AND learner_id=:u"),
            {"c": cls["class_id"], "u": learner_id}).scalar()
        if not enr:
            enr = c.execute(text(
                "INSERT INTO enrollments (class_id, learner_id) VALUES (:c,:u) RETURNING id"),
                {"c": cls["class_id"], "u": learner_id}).scalar()
        return {"enrollment_id": enr, "path_id": cls["path_id"], "title": cls["title"]}
