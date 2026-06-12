"""Runtime service (#10/#11): drives a Learner through a Block — persists the
per-(Learner, Block) Profile and run state, scores quizzes, records Attempts, and
triggers unbounded Regeneration on failure. Deterministic parts live in runtime.py."""
from sqlalchemy import text

from services.db import engine
from services.runtime import band_profile, route, transition


def _answer_key(conn, block_id, kind):
    return [r[0] for r in conn.execute(text(
        """SELECT q.answer_index FROM questions q
           JOIN quizzes qz ON qz.id = q.quiz_id
           JOIN slides s ON s.id = qz.slide_id
           WHERE s.block_id = :b AND qz.kind = :k ORDER BY q.sort_order"""),
        {"b": block_id, "k": kind}).all()]


def _latest_snapshot(conn, enrollment_id, block_id):
    """The most recent regenerated content snapshot for this (Learner, Block), or None.
    After a regeneration the learner works on this snapshot, not the Base Version."""
    import json as _json
    row = conn.execute(text(
        """SELECT content_snapshot FROM attempts
           WHERE enrollment_id=:e AND block_id=:b AND content_snapshot IS NOT NULL
           ORDER BY cycle_number DESC LIMIT 1"""),
        {"e": enrollment_id, "b": block_id}).scalar()
    if row is None:
        return None
    return row if isinstance(row, dict) else _json.loads(row)


def _snapshot_key(snap, kind):
    """Answer key from a regenerated snapshot's quiz (the snapshot is self-contained)."""
    field = "diagnostico" if kind == "diagnostic" else "avaliativo"
    perguntas = (snap.get(field) or {}).get("perguntas") or []
    return [int(p.get("resposta", 0) or 0) for p in perguntas]


def _snapshot_quiz_view(kind, perguntas):
    """Player-shaped quiz from snapshot questions — WITHOUT the answer key (no leak)."""
    questions = []
    for i, p in enumerate(perguntas or []):
        questions.append({"id": i, "body": p.get("pergunta", ""),
                          "alternatives": [{"position": j, "body": a}
                                           for j, a in enumerate(p.get("alternativas") or [])]})
    return {"kind": kind, "questions": questions}


# Section dispositions tried on regeneration (#7). Keys are stamped by the Authoring
# Agent (APPROACH_LAYOUT); applied here as each content lamina's `layout.order` so the
# regenerated version is arranged differently — not just re-worded. The frontend's
# sectionOrder() reads layout.order; unknown sections are appended, so nothing is lost.
SECTION_VARIANTS = {
    "padrao":  ["title", "body", "bullets", "images", "callouts"],
    "topicos": ["title", "bullets", "body", "images", "callouts"],
    "visual":  ["title", "images", "body", "bullets", "callouts"],
    "revisao": ["title", "callouts", "body", "bullets", "images"],
    "enxuto":  ["title", "body", "callouts", "bullets", "images"],
}


def _snapshot_to_stages(snap):
    """Transform a regenerated block snapshot into the same `stages` shape the Base
    Version view returns. Answer keys are stripped (scoring stays server-side)."""
    stages = []
    variant_order = SECTION_VARIANTS.get(snap.get("layout_variant"))

    def add(stage_type, title, body=None, bullets=None, images=None, quiz=None):
        stages.append({"sort_order": len(stages), "stage_type": stage_type, "title": title,
                       "body": body, "bullets": bullets, "images": images or [], "quiz": quiz})

    prob = snap.get("problematizacao") or {}
    add("problematizacao", prob.get("titulo"), body=prob.get("conteudo"), images=snap.get("images") or [])
    obj = snap.get("objetivos") or {}
    add("objetivos", obj.get("titulo"), bullets=obj.get("objetivos"))
    diag = snap.get("diagnostico") or {}
    add("quiz_diagnostico", diag.get("titulo"), quiz=_snapshot_quiz_view("diagnostic", diag.get("perguntas")))
    for pg in snap.get("conteudo") or []:
        add("conteudo", pg.get("titulo"), body=pg.get("paragrafo") or pg.get("conteudo"), bullets=pg.get("topicos"))
        if pg.get("callouts"):
            stages[-1]["callouts"] = pg.get("callouts")
        if variant_order:  # disposition for this regeneration approach (#7)
            stages[-1]["layout"] = {"order": variant_order}
    recap = snap.get("block_recap") or {}
    add("block_recap", recap.get("titulo"), body=recap.get("conteudo"))
    aval = snap.get("avaliativo") or {}
    add("quiz_avaliativo", aval.get("titulo"), quiz=_snapshot_quiz_view("evaluative", aval.get("perguntas")))
    summ = snap.get("block_summary") or {}
    add("block_summary", summ.get("titulo"), body=summ.get("conteudo"))
    return stages


_DONE_STATES = ("passed", "skipped_alta", "completed")


def list_blocks_for_learner(enrollment_id):
    """Blocks of the enrollment's Path with per-Learner status + sequential lock (#4). A
    block is 'done' when its run state is passed/skipped_alta/completed. When the Path
    requires prerequisites, a block stays locked until the previous block is done. None if
    the enrollment is unknown."""
    with engine.connect() as conn:
        path = conn.execute(text(
            """SELECT lp.id, lp.title, lp.requires_prerequisite FROM enrollments e
               JOIN classes cl ON cl.id = e.class_id
               JOIN learning_paths lp ON lp.id = cl.learning_path_id WHERE e.id=:e"""),
            {"e": enrollment_id}).mappings().first()
        if not path:
            return None
        blocks = conn.execute(text(
            "SELECT id, sort_order, title FROM blocks WHERE learning_path_id=:p ORDER BY sort_order"),
            {"p": path["id"]}).mappings().all()
        states = dict(conn.execute(text(
            "SELECT block_id, state FROM block_run_states WHERE enrollment_id=:e"),
            {"e": enrollment_id}).all())
        counts = dict(conn.execute(text(
            "SELECT block_id, count(*) FROM slides WHERE block_id IN "
            "(SELECT id FROM blocks WHERE learning_path_id=:p) GROUP BY block_id"),
            {"p": path["id"]}).all())
        requires = bool(path["requires_prerequisite"])
        out, prev_done = [], True
        for b in blocks:
            st = states.get(b["id"]) or "not_started"
            done = st in _DONE_STATES
            # A block already done stays open (revisit); only not-yet-done blocks lock.
            out.append({"id": b["id"], "sort_order": b["sort_order"], "title": b["title"],
                        "stages": int(counts.get(b["id"], 0)), "state": st, "done": done,
                        "locked": requires and not prev_done and not done})
            prev_done = done
    return {"path_id": path["id"], "path_title": path["title"],
            "requires_prerequisite": requires, "blocks": out}


def block_locked(enrollment_id, block_id):
    """True if the Path requires prerequisites and the immediately previous block (by
    sort_order) is not yet done (#4)."""
    with engine.connect() as conn:
        row = conn.execute(text(
            """SELECT lp.requires_prerequisite FROM blocks b
               JOIN learning_paths lp ON lp.id = b.learning_path_id WHERE b.id=:b"""),
            {"b": block_id}).mappings().first()
        if not row or not row["requires_prerequisite"]:
            return False
        # An already-done block stays open for revisiting.
        own = conn.execute(text(
            "SELECT state FROM block_run_states WHERE enrollment_id=:e AND block_id=:b"),
            {"e": enrollment_id, "b": block_id}).scalar()
        if own in _DONE_STATES:
            return False
        prev = conn.execute(text(
            """SELECT b2.id FROM blocks b1
               JOIN blocks b2 ON b2.learning_path_id = b1.learning_path_id
                              AND b2.sort_order < b1.sort_order
               WHERE b1.id=:b ORDER BY b2.sort_order DESC LIMIT 1"""), {"b": block_id}).scalar()
        if prev is None:
            return False  # first block is always open
        st = conn.execute(text(
            "SELECT state FROM block_run_states WHERE enrollment_id=:e AND block_id=:b"),
            {"e": enrollment_id, "b": prev}).scalar()
        return st not in _DONE_STATES


def submit_diagnostic(enrollment_id, block_id, selected):
    """Score the Block's Diagnostic, band the Profile, persist it + the run state,
    and return the route (ADR-0004/0010)."""
    from services.runtime import score_quiz

    with engine.begin() as conn:
        # The diagnostic is taken ONCE per block (#16/ADR-0010): if already diagnosed,
        # return the existing Profile instead of re-scoring — never let it be redone.
        existing = conn.execute(text(
            "SELECT band, diagnostic_score FROM block_profiles WHERE enrollment_id=:e AND block_id=:b"),
            {"e": enrollment_id, "b": block_id}).mappings().first()
        if existing:
            st = conn.execute(text(
                "SELECT state FROM block_run_states WHERE enrollment_id=:e AND block_id=:b"),
                {"e": enrollment_id, "b": block_id}).scalar()
            prof = existing["band"]
            return {"score": existing["diagnostic_score"], "profile": prof,
                    "route": route(prof), "state": st or "diagnosed", "already_diagnosed": True}
        key = _answer_key(conn, block_id, "diagnostic")
        score = score_quiz(selected, key)
        profile = band_profile(score)
        conn.execute(text(
            """INSERT INTO block_profiles (enrollment_id, block_id, band, diagnostic_score)
               VALUES (:e,:b,:band,:score)
               ON CONFLICT (enrollment_id, block_id)
               DO UPDATE SET band=:band, diagnostic_score=:score, diagnosed_at=now()"""),
            {"e": enrollment_id, "b": block_id, "band": profile, "score": score})
        state = transition("not_started", "diagnosed", profile=profile)
        conn.execute(text(
            """INSERT INTO block_run_states (enrollment_id, block_id, state)
               VALUES (:e,:b,:s)
               ON CONFLICT (enrollment_id, block_id) DO UPDATE SET state=:s, updated_at=now()"""),
            {"e": enrollment_id, "b": block_id, "s": state})

    return {"score": score, "profile": profile, "route": route(profile), "state": state}


def submit_evaluative(enrollment_id, block_id, selected):
    """Score the Block's Evaluative; record an Attempt; on pass -> passed, on fail ->
    regenerating (unbounded — ADR-0007/0009). Returns the outcome."""
    import json as _json
    from services.runtime import score_quiz, evaluative_passed

    with engine.begin() as conn:
        # If a regeneration is active, score against the snapshot's key (#11/#12); else base.
        snap = _latest_snapshot(conn, enrollment_id, block_id)
        key = _snapshot_key(snap, "evaluative") if snap else _answer_key(conn, block_id, "evaluative")
        score = score_quiz(selected, key)
        passed = evaluative_passed(score)
        cycle = conn.execute(text(
            "SELECT count(*) FROM attempts WHERE enrollment_id=:e AND block_id=:b"),
            {"e": enrollment_id, "b": block_id}).scalar()
        # Persist the learner's per-question answers + key (#21) so the dashboard can show,
        # attempt by attempt, what was marked (correct / incorrect / blank).
        conn.execute(text(
            """INSERT INTO attempts (enrollment_id, block_id, cycle_number, evaluative_score, passed, answers, answer_key)
               VALUES (:e,:b,:c,:score,:passed, CAST(:ans AS JSONB), CAST(:key AS JSONB))"""),
            {"e": enrollment_id, "b": block_id, "c": cycle, "score": score, "passed": passed,
             "ans": _json.dumps(list(selected)), "key": _json.dumps(list(key))})
        state = transition("awaiting_evaluative", "evaluated", passed=passed)
        conn.execute(text(
            """INSERT INTO block_run_states (enrollment_id, block_id, state)
               VALUES (:e,:b,:s)
               ON CONFLICT (enrollment_id, block_id) DO UPDATE SET state=:s, updated_at=now()"""),
            {"e": enrollment_id, "b": block_id, "s": state})

    return {"score": score, "passed": passed, "state": state, "cycle": cycle}


def get_block_for_learner(enrollment_id, block_id):
    """The playable view of a Block for a Learner: stages (content + quizzes) in order,
    plus the learner's run state and Profile. Questions carry their alternatives but
    NEVER the answer key (answer_index) — scoring happens server-side only. Returns
    None if the Block does not exist."""
    with engine.connect() as conn:
        block = conn.execute(text(
            """SELECT b.id, b.title, b.description, lp.title AS path_title, c.title AS course_title,
                      lp.allow_blank_answers
               FROM blocks b
               JOIN learning_paths lp ON lp.id = b.learning_path_id
               JOIN courses c ON c.id = lp.course_id
               WHERE b.id = :b"""), {"b": block_id}).mappings().first()
        if not block:
            return None
        allow_blank = bool(block["allow_blank_answers"])
        state = conn.execute(text(
            "SELECT state FROM block_run_states WHERE enrollment_id=:e AND block_id=:b"),
            {"e": enrollment_id, "b": block_id}).scalar()
        profile = conn.execute(text(
            "SELECT band, diagnostic_score FROM block_profiles WHERE enrollment_id=:e AND block_id=:b"),
            {"e": enrollment_id, "b": block_id}).mappings().first()

        # If a regeneration is active, serve the latest snapshot (re-taught content +
        # its own evaluative) instead of the Base Version (#11/#12). Keys stay stripped.
        from services import image_service
        snap = _latest_snapshot(conn, enrollment_id, block_id)
        if snap is not None:
            stages = _snapshot_to_stages(snap)
            for st in stages:  # snapshot images carry expiring presigned URLs — re-sign (#3)
                image_service.hydrate_image_list(conn, st.get("images"))
            return {
                "block": dict(block),
                "state": state or "not_started",
                "profile": dict(profile) if profile else None,
                "stages": stages,
                "regenerated": True,
                "allow_blank": allow_blank,
            }

        slides = conn.execute(text(
            """SELECT id, sort_order, stage_type, title, body, bullets, callouts, layout
               FROM slides WHERE block_id=:b ORDER BY sort_order"""), {"b": block_id}).mappings().all()

        stages = []
        for s in slides:
            stage = {"sort_order": s["sort_order"], "stage_type": s["stage_type"],
                     "title": s["title"], "body": s["body"], "bullets": s["bullets"],
                     "callouts": s["callouts"],
                     "layout": image_service.hydrate_layout_urls(conn, s["layout"]),
                     "images": image_service.images_for_slide(conn, s["id"]), "quiz": None}
            quiz = conn.execute(text(
                "SELECT id, kind FROM quizzes WHERE slide_id = :s"), {"s": s["id"]}).mappings().first()
            if quiz:
                questions = []
                for q in conn.execute(text(
                    "SELECT id, body FROM questions WHERE quiz_id=:q ORDER BY sort_order"),
                        {"q": quiz["id"]}).mappings().all():
                    alts = conn.execute(text(
                        "SELECT position, body FROM alternatives WHERE question_id=:q ORDER BY position"),
                        {"q": q["id"]}).mappings().all()
                    questions.append({"id": q["id"], "body": q["body"],
                                      "alternatives": [dict(a) for a in alts]})
                stage["quiz"] = {"kind": quiz["kind"], "questions": questions}
            stages.append(stage)

    return {
        "block": dict(block),
        "state": state or "not_started",
        "profile": dict(profile) if profile else None,
        "stages": stages,
        "allow_blank": allow_blank,
    }


def _base_artifact(conn, block_id):
    """Reconstruct the Base Version block as a snapshot-shaped dict — the sanfona seed for
    the FIRST regeneration (mirrors persist_block's stage layout). Content only; the agent
    regenerates the evaluative itself."""
    slides = conn.execute(text(
        "SELECT stage_type, title, body, bullets, callouts FROM slides WHERE block_id=:b ORDER BY sort_order"),
        {"b": block_id}).mappings().all()
    art = {"problematizacao": {}, "objetivos": {}, "conteudo": [],
           "block_recap": {}, "block_summary": {}}
    for s in slides:
        st = s["stage_type"]
        if st == "problematizacao":
            art["problematizacao"] = {"titulo": s["title"], "conteudo": s["body"]}
        elif st == "objetivos":
            art["objetivos"] = {"titulo": s["title"], "objetivos": s["bullets"] or []}
        elif st == "conteudo":
            art["conteudo"].append({"titulo": s["title"], "paragrafo": s["body"],
                                    "topicos": s["bullets"], "callouts": s["callouts"]})
        elif st == "block_recap":
            art["block_recap"] = {"titulo": s["title"], "conteudo": s["body"]}
        elif st == "block_summary":
            art["block_summary"] = {"titulo": s["title"], "conteudo": s["body"]}
    return art


def prior_artifact(enrollment_id, block_id):
    """The content the Learner just failed on — the sanfona seed for the next Regeneration:
    the latest snapshot if one exists, else the reconstructed Base Version (ADR-0007)."""
    with engine.connect() as conn:
        snap = _latest_snapshot(conn, enrollment_id, block_id)
        return snap if snap is not None else _base_artifact(conn, block_id)


def tried_approaches(enrollment_id, block_id):
    """The approach descriptions already attempted on this (Learner, Block) — the
    sanfona seed so regeneration diversifies instead of repeating a failed one."""
    with engine.connect() as conn:
        return [r[0] for r in conn.execute(text(
            """SELECT approach_description FROM attempts
               WHERE enrollment_id=:e AND block_id=:b AND approach_description IS NOT NULL
               ORDER BY cycle_number"""),
            {"e": enrollment_id, "b": block_id}).all()]


def regenerate(enrollment_id, block_id, generate_fn, paid_by_user_id=None):
    """Produce a new representation for a failing Learner and persist it as a new
    Attempt snapshot (ADR-0007/0009), then reopen the run for another Evaluative
    (regenerating -> awaiting_evaluative; the loop is unbounded). `generate_fn(tried)`
    returns {"approach": str, "block": dict}; `paid_by_user_id` attributes the cost to
    the Educator whose key was spent (ADR-0011)."""
    import json

    with engine.begin() as conn:
        tried = [r[0] for r in conn.execute(text(
            """SELECT approach_description FROM attempts
               WHERE enrollment_id=:e AND block_id=:b AND approach_description IS NOT NULL"""),
            {"e": enrollment_id, "b": block_id}).all()]
        produced = generate_fn(tried)
        cycle = conn.execute(text(
            "SELECT count(*) FROM attempts WHERE enrollment_id=:e AND block_id=:b"),
            {"e": enrollment_id, "b": block_id}).scalar()
        conn.execute(text(
            """INSERT INTO attempts (enrollment_id, block_id, cycle_number, approach_description, content_snapshot, paid_by_user_id)
               VALUES (:e,:b,:c,:appr,:snap,:paid)"""),
            {"e": enrollment_id, "b": block_id, "c": cycle, "paid": paid_by_user_id,
             "appr": produced["approach"], "snap": json.dumps(produced["block"])})
        current = conn.execute(text(
            "SELECT state FROM block_run_states WHERE enrollment_id=:e AND block_id=:b"),
            {"e": enrollment_id, "b": block_id}).scalar()
        state = transition(current or "regenerating", "retook")
        conn.execute(text(
            """INSERT INTO block_run_states (enrollment_id, block_id, state)
               VALUES (:e,:b,:s)
               ON CONFLICT (enrollment_id, block_id) DO UPDATE SET state=:s, updated_at=now()"""),
            {"e": enrollment_id, "b": block_id, "s": state})

    return {"cycle": cycle, "approach": produced["approach"], "tried_before": tried, "state": state}


