"""Authoring pipeline (#7 / ADR-0010): generate one Block per Summary topic, each
with its own stage sequence (problematizacao -> objetivos -> Diagnostic[20-30] ->
conteudo[paginated] -> Block Recap -> Evaluative -> Block Summary), persisted to Postgres.
"""
from sqlalchemy import text

from services.db import engine


def _insert_slide(conn, block_id, order, stage, title, body=None, bullets=None, callouts=None):
    import json as _json
    return conn.execute(
        text("""INSERT INTO slides (block_id, sort_order, stage_type, title, body, bullets, callouts)
                VALUES (:b,:o,:s,:t,:body,:bul,:cal) RETURNING id"""),
        {"b": block_id, "o": order, "s": stage, "t": title, "body": body,
         "bul": _json.dumps(bullets) if bullets is not None else None,
         "cal": _json.dumps(callouts) if callouts is not None else None},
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
                      body=page.get("paragrafo") or page.get("conteudo"), bullets=page.get("topicos"),
                      callouts=page.get("callouts")); order += 1; n += 1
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


def set_path_status(path_id: int, status: str):
    """Lifecycle transition for a published Path (#10): 'archived' hides it from learners;
    'published' restores it. Validated against the allowed set."""
    if status not in ("published", "archived"):
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail="Status inválido.")
    with engine.begin() as conn:
        conn.execute(text("UPDATE learning_paths SET status=:s WHERE id=:p"), {"s": status, "p": path_id})
    return {"status": status}


def discard_path(path_id: int):
    """Delete a Path and its owning Course (cascades blocks/slides/objectives/topics).
    Used to discard an in-progress draft. Ownership is enforced by the controller."""
    with engine.begin() as conn:
        course_id = conn.execute(
            text("SELECT course_id FROM learning_paths WHERE id=:p"), {"p": path_id}).scalar()
        if course_id is None:
            return {"deleted": False}
        conn.execute(text("DELETE FROM courses WHERE id=:c"), {"c": course_id})
    return {"deleted": True}


def set_requires_prerequisite(path_id: int, enabled: bool):
    """Toggle whether the Path's Blocks must be done in order (#4). Educator-controlled."""
    with engine.begin() as conn:
        conn.execute(text("UPDATE learning_paths SET requires_prerequisite=:v WHERE id=:p"),
                     {"v": bool(enabled), "p": path_id})
    return {"requires_prerequisite": bool(enabled)}


def set_allow_blank_answers(path_id: int, enabled: bool):
    """Toggle whether learners may leave quiz questions blank (#20). Educator-controlled."""
    with engine.begin() as conn:
        conn.execute(text("UPDATE learning_paths SET allow_blank_answers=:v WHERE id=:p"),
                     {"v": bool(enabled), "p": path_id})
    return {"allow_blank_answers": bool(enabled)}


def get_path_detail(path_id: int):
    """Draft/working detail for the authoring wizard: title, status, objectives, topics."""
    with engine.connect() as conn:
        path = conn.execute(text(
            "SELECT id, title, status, requires_prerequisite, allow_blank_answers FROM learning_paths WHERE id=:p"),
            {"p": path_id}).mappings().first()
        if not path:
            return None
        objectives = [r[0] for r in conn.execute(text(
            "SELECT body FROM objectives_specific WHERE learning_path_id=:p ORDER BY sort_order"), {"p": path_id}).all()]
        topics = conn.execute(text(
            "SELECT id, title, depth FROM summary_topics WHERE learning_path_id=:p ORDER BY sort_order"), {"p": path_id}).mappings().all()
    return {"id": path["id"], "title": path["title"], "status": path["status"],
            "requires_prerequisite": bool(path["requires_prerequisite"]),
            "allow_blank_answers": bool(path["allow_blank_answers"]),
            "objectives": objectives, "topics": [dict(t) for t in topics]}


def get_block_slides(block_id: int):
    """A Block's slides (editable Base Version) for the educator. Includes quiz
    questions WITH the answer key (answer_index) — the educator may see/edit it,
    unlike the learner view. None if missing."""
    with engine.connect() as conn:
        block = conn.execute(text(
            "SELECT id, title FROM blocks WHERE id=:b"), {"b": block_id}).mappings().first()
        if not block:
            return None
        slides = conn.execute(text(
            """SELECT id, sort_order, stage_type, title, body, bullets, callouts, layout
               FROM slides WHERE block_id=:b ORDER BY sort_order"""), {"b": block_id}).mappings().all()

        from services import image_service
        out = []
        for s in slides:
            slide = dict(s)
            slide["images"] = image_service.images_for_slide(conn, s["id"])
            slide["layout"] = image_service.hydrate_layout_urls(conn, slide.get("layout"))
            quiz = conn.execute(text(
                "SELECT id, kind FROM quizzes WHERE slide_id=:s"), {"s": s["id"]}).mappings().first()
            if quiz:
                questions = []
                for q in conn.execute(text(
                    "SELECT id, body, answer_index FROM questions WHERE quiz_id=:q ORDER BY sort_order"),
                        {"q": quiz["id"]}).mappings().all():
                    alts = conn.execute(text(
                        "SELECT position, body FROM alternatives WHERE question_id=:q ORDER BY position"),
                        {"q": q["id"]}).mappings().all()
                    questions.append({"id": q["id"], "body": q["body"],
                                      "answer_index": q["answer_index"],
                                      "alternatives": [dict(a) for a in alts]})
                slide["quiz"] = {"kind": quiz["kind"], "questions": questions}
            else:
                slide["quiz"] = None
            out.append(slide)
    return {"block": dict(block), "slides": out}


def save_block_slides(block_id: int, slides):
    """Persist edited Base Version: slide title/body/bullets and, for quiz slides,
    the question body / answer key / alternatives. Scoped to this block (a question
    is only updated if it belongs to a quiz on a slide in this block). Returns counts."""
    import json as _json

    updated_slides = 0
    updated_questions = 0
    with engine.begin() as conn:
        for s in slides or []:
            if "id" not in s:
                continue
            # Only update fields actually present in the payload (a layout-only PUT must
            # not wipe title/body, etc.).
            sets, params = [], {"id": s["id"], "blk": block_id}
            if "title" in s:
                sets.append("title=:t"); params["t"] = s.get("title")
            if "body" in s:
                sets.append("body=:b"); params["b"] = s.get("body")
            if "bullets" in s:
                sets.append("bullets=CAST(:bul AS JSONB)")
                params["bul"] = _json.dumps(s["bullets"]) if s["bullets"] is not None else None
            if "callouts" in s:
                sets.append("callouts=CAST(:cal AS JSONB)")
                params["cal"] = _json.dumps(s["callouts"]) if s["callouts"] is not None else None
            if "layout" in s:
                sets.append("layout=CAST(:lay AS JSONB)")
                params["lay"] = _json.dumps(s["layout"]) if s["layout"] is not None else None
            if sets:
                r = conn.execute(text(
                    f"UPDATE slides SET {', '.join(sets)} WHERE id=:id AND block_id=:blk"), params)
                updated_slides += r.rowcount

            quiz = s.get("quiz")
            if quiz and quiz.get("questions"):
                for q in quiz["questions"]:
                    if "id" not in q:
                        continue
                    # Ownership: the question must belong to a quiz on a slide in this block.
                    rq = conn.execute(text(
                        """UPDATE questions SET body=:body, answer_index=:ai
                           WHERE id=:qid AND quiz_id IN (
                               SELECT qz.id FROM quizzes qz
                               JOIN slides sl ON sl.id = qz.slide_id
                               WHERE sl.block_id = :blk)"""),
                        {"body": q.get("body", ""), "ai": int(q.get("answer_index", 0) or 0),
                         "qid": q["id"], "blk": block_id})
                    if rq.rowcount:
                        updated_questions += 1
                        for alt in q.get("alternatives", []) or []:
                            conn.execute(text(
                                "UPDATE alternatives SET body=:b WHERE question_id=:q AND position=:p"),
                                {"b": alt.get("body", ""), "q": q["id"], "p": alt.get("position")})
    return {"updated": updated_slides, "updated_questions": updated_questions}


def add_slide(block_id: int, stage_type: str = "conteudo", title: str = "Novo slide"):
    """Add a blank slide to a Block (#15 — add slides in the canvas). Appended at the end;
    returns it in the same shape as get_block_slides' items."""
    with engine.begin() as conn:
        order = conn.execute(text(
            "SELECT COALESCE(MAX(sort_order)+1, 0) FROM slides WHERE block_id=:b"), {"b": block_id}).scalar()
        sid = conn.execute(text(
            "INSERT INTO slides (block_id, sort_order, stage_type, title, body) "
            "VALUES (:b,:o,:s,:t,'') RETURNING id"),
            {"b": block_id, "o": order, "s": stage_type, "t": title}).scalar()
    return {"id": sid, "sort_order": order, "stage_type": stage_type, "title": title,
            "body": "", "bullets": None, "callouts": None, "layout": None, "quiz": None, "images": []}


def delete_slide(slide_id: int):
    """Delete a slide (#15). Cascades to its images links + quiz (schema ON DELETE CASCADE)."""
    with engine.begin() as conn:
        conn.execute(text("DELETE FROM slides WHERE id=:s"), {"s": slide_id})
    return {"deleted": True}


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


async def _illustrate_blocks(path_id: int, results, generated, image_gen=None):
    """One AI illustration per Block on the Educator's key (#3/ADR-0011), attached to the
    Block's problematização slide — only when the Educator enabled image generation. A single
    image failure never aborts authoring, but the outcome is REPORTED (generated/failed/error)
    so the educator knows whether images came through, instead of failing silently. Returns a
    summary dict. `image_gen` is injected in tests."""
    import logging
    from services import keys_service, image_service

    with engine.connect() as conn:
        educator_id = conn.execute(text(
            "SELECT c.created_by FROM learning_paths lp JOIN courses c ON c.id=lp.course_id WHERE lp.id=:p"),
            {"p": path_id}).scalar()
    if not educator_id or not keys_service.get_image_prefs(educator_id):
        return {"requested": False, "generated": 0, "failed": 0, "error": None}

    gen = image_gen or image_service.generate_image_bytes
    generated_n, failed_n, first_err = 0, 0, None
    for r, (topic, block_json) in zip(results, generated):
        try:
            prob = block_json.get("problematizacao") or {}
            label = prob.get("titulo") or topic["title"]
            with engine.connect() as conn:
                slide_id = conn.execute(text(
                    "SELECT id FROM slides WHERE block_id=:b ORDER BY sort_order LIMIT 1"),
                    {"b": r["block_id"]}).scalar()
            raw, ct = await gen(
                f"Ilustração didática, estilo flat moderno, sem texto, para: {label}", educator_id)
            image_service.attach_image(slide_id, raw, label, educator_id=educator_id,
                                       content_type=ct, ai_generated=True)
            r["image"] = True
            generated_n += 1
        except Exception as e:  # noqa: BLE001 — best-effort, but record the cause
            r["image"] = False
            failed_n += 1
            if first_err is None:
                first_err = str(getattr(e, "detail", None) or e)[:200]
            logging.getLogger("authoring").warning("block image failed: %s", first_err)
    return {"requested": True, "generated": generated_n, "failed": failed_n, "error": first_err}


async def generate_path_blocks(path_id: int, llm, context: str = "", limit: int = None, image_gen=None):
    """Regenerate Blocks of a Path from its Summary topics. Replaces existing blocks.
    `limit` caps how many topics are generated (preview / cheaper test). When the Educator
    enabled image generation, also attaches one AI illustration per Block (#3)."""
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

    # Generate ALL blocks first (no DB writes yet) so a mid-way failure doesn't wipe the
    # existing blocks and leave the path half-generated.
    generated = []
    for topic in topics:
        block_json = await llm.generate_block(topic["title"], obj_text, context)
        if not isinstance(block_json, dict) or not block_json.get("conteudo"):
            from fastapi import HTTPException
            keys = list(block_json.keys()) if isinstance(block_json, dict) else []
            raise HTTPException(status_code=502, detail=(
                f"A IA não retornou um bloco válido para '{topic['title']}' após 3 tentativas. "
                f"Verifique se o modelo configurado no Perfil suporta respostas longas (recomendado: gpt-4o). "
                f"Campos recebidos: {keys or 'nenhum'}."))
        generated.append((topic, block_json))

    results = []
    with engine.begin() as conn:
        conn.execute(text("DELETE FROM blocks WHERE learning_path_id=:p"), {"p": path_id})
        for i, (topic, block_json) in enumerate(generated):
            block_id, n_slides = persist_block(conn, path_id, i, topic["id"], topic["title"], block_json)
            results.append({"block_id": block_id, "title": topic["title"], "slides": n_slides})

    images = await _illustrate_blocks(path_id, results, generated, image_gen)
    return {"path_id": path_id, "blocks_created": len(results), "blocks": results, "images": images}
