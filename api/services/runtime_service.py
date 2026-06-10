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


def submit_diagnostic(enrollment_id, block_id, selected):
    """Score the Block's Diagnostic, band the Profile, persist it + the run state,
    and return the route (ADR-0004/0010)."""
    from services.runtime import score_quiz

    with engine.begin() as conn:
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
    from services.runtime import score_quiz, evaluative_passed

    with engine.begin() as conn:
        key = _answer_key(conn, block_id, "evaluative")
        score = score_quiz(selected, key)
        passed = evaluative_passed(score)
        cycle = conn.execute(text(
            "SELECT count(*) FROM attempts WHERE enrollment_id=:e AND block_id=:b"),
            {"e": enrollment_id, "b": block_id}).scalar()
        conn.execute(text(
            """INSERT INTO attempts (enrollment_id, block_id, cycle_number, evaluative_score, passed)
               VALUES (:e,:b,:c,:score,:passed)"""),
            {"e": enrollment_id, "b": block_id, "c": cycle, "score": score, "passed": passed})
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
            "SELECT id, title, description FROM blocks WHERE id = :b"), {"b": block_id}).mappings().first()
        if not block:
            return None
        state = conn.execute(text(
            "SELECT state FROM block_run_states WHERE enrollment_id=:e AND block_id=:b"),
            {"e": enrollment_id, "b": block_id}).scalar()
        profile = conn.execute(text(
            "SELECT band, diagnostic_score FROM block_profiles WHERE enrollment_id=:e AND block_id=:b"),
            {"e": enrollment_id, "b": block_id}).mappings().first()
        slides = conn.execute(text(
            """SELECT id, sort_order, stage_type, title, body, bullets
               FROM slides WHERE block_id=:b ORDER BY sort_order"""), {"b": block_id}).mappings().all()

        from services.image_service import images_for_slide
        stages = []
        for s in slides:
            stage = {"sort_order": s["sort_order"], "stage_type": s["stage_type"],
                     "title": s["title"], "body": s["body"], "bullets": s["bullets"],
                     "images": images_for_slide(conn, s["id"]), "quiz": None}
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
    }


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


