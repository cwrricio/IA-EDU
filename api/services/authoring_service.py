"""Authoring pipeline (#7 / ADR-0010): generate one Block per Summary topic, each
with its own stage sequence (problematizacao -> objetivos -> Diagnostic[20-30] ->
conteudo[paginated] -> Block Recap -> Evaluative -> Block Summary), persisted to Postgres.
"""
from sqlalchemy import text

from services.db import engine


def _insert_slide(conn, block_id, order, stage, title, body=None, bullets=None):
    import json as _json
    return conn.execute(
        text("""INSERT INTO slides (block_id, sort_order, stage_type, title, body, bullets)
                VALUES (:b,:o,:s,:t,:body,:bul) RETURNING id"""),
        {"b": block_id, "o": order, "s": stage, "t": title, "body": body,
         "bul": _json.dumps(bullets) if bullets is not None else None},
    ).scalar()


def _insert_quiz(conn, slide_id, kind, perguntas):
    quiz_id = conn.execute(text("INSERT INTO quizzes (slide_id, kind) VALUES (:s,:k) RETURNING id"),
                           {"s": slide_id, "k": kind}).scalar()
    for qi, q in enumerate(perguntas or []):
        question_id = conn.execute(
            text("INSERT INTO questions (quiz_id, sort_order, body, answer_index) VALUES (:q,:o,:b,:a) RETURNING id"),
            {"q": quiz_id, "o": qi, "b": q.get("pergunta", ""), "a": int(q.get("resposta", 0) or 0)},
        ).scalar()
        for ai, alt in enumerate(q.get("alternativas", []) or []):
            conn.execute(text("INSERT INTO alternatives (question_id, position, body) VALUES (:q,:p,:b)"),
                         {"q": question_id, "p": ai, "b": alt})


def persist_block(conn, path_id, sort_order, topic_id, title, block_json):
    """Persist one generated Block (its slides + quizzes) in stage order. Returns slide count."""
    block_id = conn.execute(
        text("INSERT INTO blocks (learning_path_id, sort_order, summary_topic_id, title) VALUES (:p,:o,:tid,:t) RETURNING id"),
        {"p": path_id, "o": sort_order, "tid": topic_id, "t": title},
    ).scalar()

    order = 0
    n = 0
    prob = block_json.get("problematizacao", {})
    _insert_slide(conn, block_id, order, "problematizacao", prob.get("titulo"), body=prob.get("conteudo")); order += 1; n += 1
    obj = block_json.get("objetivos", {})
    _insert_slide(conn, block_id, order, "objetivos", obj.get("titulo"), bullets=obj.get("objetivos")); order += 1; n += 1
    diag = block_json.get("diagnostico", {})
    sid = _insert_slide(conn, block_id, order, "quiz_diagnostico", diag.get("titulo")); order += 1; n += 1
    _insert_quiz(conn, sid, "diagnostic", diag.get("perguntas"))
    for page in block_json.get("conteudo", []) or []:
        _insert_slide(conn, block_id, order, "conteudo", page.get("titulo"),
                      body=page.get("paragrafo") or page.get("conteudo"), bullets=page.get("topicos")); order += 1; n += 1
    recap = block_json.get("block_recap", {})
    _insert_slide(conn, block_id, order, "block_recap", recap.get("titulo"), body=recap.get("conteudo")); order += 1; n += 1
    aval = block_json.get("avaliativo", {})
    sid = _insert_slide(conn, block_id, order, "quiz_avaliativo", aval.get("titulo")); order += 1; n += 1
    _insert_quiz(conn, sid, "evaluative", aval.get("perguntas"))
    summ = block_json.get("block_summary", {})
    _insert_slide(conn, block_id, order, "block_summary", summ.get("titulo"), body=summ.get("conteudo")); order += 1; n += 1
    return block_id, n


def save_objectives(path_id: int, objectives):
    """Replace a Path's specific objectives with the educator-edited list (Curation Gate)."""
    with engine.begin() as conn:
        conn.execute(text("DELETE FROM objectives_specific WHERE learning_path_id=:p"), {"p": path_id})
        for i, o in enumerate(objectives or []):
            if str(o).strip():
                conn.execute(text(
                    "INSERT INTO objectives_specific (learning_path_id, sort_order, body) VALUES (:p,:o,:b)"),
                    {"p": path_id, "o": i, "b": str(o).strip()})
    return {"saved": len([o for o in (objectives or []) if str(o).strip()])}


def save_topics(path_id: int, topics):
    """Replace a Path's Summary topics with the educator-edited list (each = a Block)."""
    with engine.begin() as conn:
        conn.execute(text("DELETE FROM summary_topics WHERE learning_path_id=:p"), {"p": path_id})
        for i, tp in enumerate(topics or []):
            if str(tp).strip():
                conn.execute(text(
                    "INSERT INTO summary_topics (learning_path_id, sort_order, title) VALUES (:p,:o,:t)"),
                    {"p": path_id, "o": i, "t": str(tp).strip()})
    return {"saved": len([t for t in (topics or []) if str(t).strip()])}


def publish_path(path_id: int):
    """Curation Gate: mark the Path published (its Blocks become the live Base Version)."""
    with engine.begin() as conn:
        conn.execute(text("UPDATE learning_paths SET status='published' WHERE id=:p"), {"p": path_id})
    return {"status": "published"}


def get_path_detail(path_id: int):
    """Draft/working detail for the authoring wizard: title, status, objectives, topics."""
    with engine.connect() as conn:
        path = conn.execute(text(
            "SELECT id, title, status FROM learning_paths WHERE id=:p"), {"p": path_id}).mappings().first()
        if not path:
            return None
        objectives = [r[0] for r in conn.execute(text(
            "SELECT body FROM objectives_specific WHERE learning_path_id=:p ORDER BY sort_order"), {"p": path_id}).all()]
        topics = conn.execute(text(
            "SELECT id, title, depth FROM summary_topics WHERE learning_path_id=:p ORDER BY sort_order"), {"p": path_id}).mappings().all()
    return {"id": path["id"], "title": path["title"], "status": path["status"],
            "objectives": objectives, "topics": [dict(t) for t in topics]}


def get_block_slides(block_id: int):
    """A Block's slides (editable Base Version) for the educator. None if missing."""
    with engine.connect() as conn:
        block = conn.execute(text(
            "SELECT id, title FROM blocks WHERE id=:b"), {"b": block_id}).mappings().first()
        if not block:
            return None
        slides = conn.execute(text(
            """SELECT id, sort_order, stage_type, title, body, bullets
               FROM slides WHERE block_id=:b ORDER BY sort_order"""), {"b": block_id}).mappings().all()
    return {"block": dict(block), "slides": [dict(s) for s in slides]}


def save_block_slides(block_id: int, slides):
    """Persist edited slide title/body (the Base Version). Only the given slide ids,
    scoped to this block. Returns how many were updated."""
    n = 0
    with engine.begin() as conn:
        for s in slides or []:
            if "id" not in s:
                continue
            r = conn.execute(text(
                """UPDATE slides SET title=:t, body=:b
                   WHERE id=:id AND block_id=:blk"""),
                {"t": s.get("title"), "b": s.get("body"), "id": s["id"], "blk": block_id})
            n += r.rowcount
    return {"updated": n}


def create_source(filename: str, storage_ref: str, course_id: int = None) -> int:
    """Insert a Source record (MinIO ref + optional course link). Returns source_id."""
    with engine.begin() as conn:
        return conn.execute(
            text("INSERT INTO sources (filename, storage_ref, course_id) VALUES (:f,:r,:c) RETURNING id"),
            {"f": filename, "r": storage_ref, "c": course_id},
        ).scalar()


def link_source_to_course(source_id: int, course_id: int) -> None:
    """Back-fill sources.course_id once the Course is created."""
    with engine.begin() as conn:
        conn.execute(
            text("UPDATE sources SET course_id=:c WHERE id=:s"),
            {"c": course_id, "s": source_id},
        )


def create_path(educator_id: int, title: str, objectives=None, topics=None, source_id: int = None):
    """Create a new Trilha owned by the Educator: a Course + Learning Path, its
    specific objectives, and the Summary topics (each becomes a Block on generation)."""
    with engine.begin() as conn:
        course_id = conn.execute(
            text("INSERT INTO courses (title, created_by) VALUES (:t,:u) RETURNING id"),
            {"t": title, "u": educator_id}).scalar()
        path_id = conn.execute(
            text("INSERT INTO learning_paths (course_id, title) VALUES (:c,:t) RETURNING id"),
            {"c": course_id, "t": title}).scalar()
        for i, o in enumerate(objectives or []):
            conn.execute(text(
                "INSERT INTO objectives_specific (learning_path_id, sort_order, body) VALUES (:p,:o,:b)"),
                {"p": path_id, "o": i, "b": o})
        for i, tp in enumerate(topics or []):
            conn.execute(text(
                "INSERT INTO summary_topics (learning_path_id, sort_order, title) VALUES (:p,:o,:t)"),
                {"p": path_id, "o": i, "t": tp})
        if source_id:
            conn.execute(
                text("UPDATE sources SET course_id=:c WHERE id=:s"),
                {"c": course_id, "s": source_id},
            )
    return {"path_id": path_id, "course_id": course_id,
            "topics_created": len(topics or []), "objectives_created": len(objectives or [])}


async def generate_path_blocks(path_id: int, llm, context: str = "", limit: int = None):
    """Regenerate Blocks of a Path from its Summary topics. Replaces existing blocks.
    `limit` caps how many topics are generated (preview / cheaper test)."""
    with engine.connect() as conn:
        topics = conn.execute(
            text("SELECT id, title FROM summary_topics WHERE learning_path_id=:p ORDER BY sort_order"),
            {"p": path_id},
        ).mappings().all()
        objectives = [r[0] for r in conn.execute(
            text("SELECT body FROM objectives_specific WHERE learning_path_id=:p ORDER BY sort_order"),
            {"p": path_id},
        ).all()]
    if limit:
        topics = topics[:limit]
    if not topics:
        return {"error": "Path sem tópicos (Summary). Gere a ementa primeiro."}

    obj_text = "; ".join(objectives)
    results = []
    for i, topic in enumerate(topics):
        block_json = await llm.generate_block(topic["title"], obj_text, context)
        with engine.begin() as conn:
            if i == 0:
                conn.execute(text("DELETE FROM blocks WHERE learning_path_id=:p"), {"p": path_id})
            block_id, n_slides = persist_block(conn, path_id, i, topic["id"], topic["title"], block_json)
        results.append({"block_id": block_id, "title": topic["title"], "slides": n_slides})

    return {"path_id": path_id, "blocks_created": len(results), "blocks": results}
