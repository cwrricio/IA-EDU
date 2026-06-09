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


def regenerate(enrollment_id, block_id, generate_fn):
    """Produce a new representation for a failing Learner and persist it as a new
    Attempt snapshot (ADR-0007/0009). `generate_fn(tried_approaches)` returns
    {"approach": str, "block": dict}; passing the already-tried approaches lets the
    generator diversify (sanfona) instead of repeating a failed one."""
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
            """INSERT INTO attempts (enrollment_id, block_id, cycle_number, approach_description, content_snapshot)
               VALUES (:e,:b,:c,:appr,:snap)"""),
            {"e": enrollment_id, "b": block_id, "c": cycle,
             "appr": produced["approach"], "snap": json.dumps(produced["block"])})

    return {"cycle": cycle, "approach": produced["approach"], "tried_before": tried}


