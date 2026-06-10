"""Test fixtures — build an isolated runtime scenario in Postgres and tear it down.
Integration-style: real DB, exercised through the service's public interface."""
import pytest
from sqlalchemy import text

from services.db import engine


def _mk_quiz(conn, block_id, order, stage, kind, keys):
    """Create a quiz slide with `keys` (the correct answer index per question)."""
    slide_id = conn.execute(
        text("INSERT INTO slides (block_id, sort_order, stage_type, title) VALUES (:b,:o,:s,'Quiz') RETURNING id"),
        {"b": block_id, "o": order, "s": stage},
    ).scalar()
    quiz_id = conn.execute(text("INSERT INTO quizzes (slide_id, kind) VALUES (:s,:k) RETURNING id"),
                           {"s": slide_id, "k": kind}).scalar()
    for i, key in enumerate(keys):
        qid = conn.execute(
            text("INSERT INTO questions (quiz_id, sort_order, body, answer_index) VALUES (:q,:o,'?',:a) RETURNING id"),
            {"q": quiz_id, "o": i, "a": key},
        ).scalar()
        for pos in range(4):
            conn.execute(text("INSERT INTO alternatives (question_id, position, body) VALUES (:q,:p,'x')"),
                         {"q": qid, "p": pos})
    return quiz_id


@pytest.fixture
def scenario():
    """A learner enrolled in a class whose path holds one Block with a diagnostic
    (answer key [0,1,2,3]) and an evaluative (answer key [0,0,0,0,0,0,0,0,0,0]) quiz."""
    ids = {}
    with engine.begin() as conn:
        ids["learner"] = conn.execute(text(
            "INSERT INTO users (username,email,password_hash,role) VALUES ('T','t_runtime@test.local','x','learner') RETURNING id")).scalar()
        ids["educator"] = conn.execute(text(
            "INSERT INTO users (username,email,password_hash,role) VALUES ('E','e_runtime@test.local','x','educator') RETURNING id")).scalar()
        ids["course"] = conn.execute(text(
            "INSERT INTO courses (title, created_by) VALUES ('TestCourse', :u) RETURNING id"), {"u": ids["educator"]}).scalar()
        ids["path"] = conn.execute(text(
            "INSERT INTO learning_paths (course_id, title) VALUES (:c,'TestPath') RETURNING id"), {"c": ids["course"]}).scalar()
        ids["class"] = conn.execute(text(
            "INSERT INTO classes (learning_path_id, title, created_by) VALUES (:p,'T',:u) RETURNING id"),
            {"p": ids["path"], "u": ids["educator"]}).scalar()
        ids["enrollment"] = conn.execute(text(
            "INSERT INTO enrollments (class_id, learner_id) VALUES (:c,:l) RETURNING id"),
            {"c": ids["class"], "l": ids["learner"]}).scalar()
        ids["block"] = conn.execute(text(
            "INSERT INTO blocks (learning_path_id, sort_order, title) VALUES (:p,0,'B') RETURNING id"),
            {"p": ids["path"]}).scalar()
        _mk_quiz(conn, ids["block"], 0, "quiz_diagnostico", "diagnostic", [0, 1, 2, 3])
        _mk_quiz(conn, ids["block"], 1, "quiz_avaliativo", "evaluative", [0] * 10)

    yield ids

    with engine.begin() as conn:
        # Delete ALL classes and courses created by the test educator (tests may create extras).
        conn.execute(text("DELETE FROM classes WHERE created_by=:u"), {"u": ids["educator"]})
        conn.execute(text("DELETE FROM courses WHERE created_by=:u"), {"u": ids["educator"]})
        # Orphaned sources (course_id = NULL) created during this test run
        conn.execute(text("DELETE FROM sources WHERE course_id IS NULL"))
        # Images created by the test educator (images.created_by has no cascade) + their links
        conn.execute(text("DELETE FROM slide_images WHERE image_id IN (SELECT id FROM images WHERE created_by IN (:a,:b))"),
                     {"a": ids["learner"], "b": ids["educator"]})
        conn.execute(text("DELETE FROM images WHERE created_by IN (:a,:b)"),
                     {"a": ids["learner"], "b": ids["educator"]})
        conn.execute(text("DELETE FROM users WHERE id IN (:a,:b)"), {"a": ids["learner"], "b": ids["educator"]})
