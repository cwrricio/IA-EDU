"""Monitorar Desempenho (#21) — class analytics. TDD: red first."""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from main import app
from services.auth import create_access_token
from services.db import engine

client = TestClient(app)


def _auth(tok):
    return {"Authorization": f"Bearer {tok}"}


def _educator_token(scenario):
    return create_access_token({"id": scenario["educator"], "role": "educator", "email": "e_runtime@test.local"})


def _learner_token(scenario):
    return create_access_token({"id": scenario["learner"], "role": "learner", "email": "t_runtime@test.local"})


@pytest.fixture
def scenario_progress(scenario):
    """Extends scenario: 1 block_profile (Dificuldade) + 2 failed attempts → 'attention'."""
    with engine.begin() as conn:
        conn.execute(text(
            "INSERT INTO block_profiles (enrollment_id, block_id, band, diagnostic_score) "
            "VALUES (:e, :b, 'dificuldade', 0.2)"
        ), {"e": scenario["enrollment"], "b": scenario["block"]})
        conn.execute(text(
            "INSERT INTO attempts (enrollment_id, block_id, cycle_number, approach_description, "
            "evaluative_score, passed, paid_by_user_id) "
            "VALUES (:e, :b, 1, 'direto', 0.4, false, :u)"
        ), {"e": scenario["enrollment"], "b": scenario["block"], "u": scenario["educator"]})
        conn.execute(text(
            "INSERT INTO attempts (enrollment_id, block_id, cycle_number, approach_description, "
            "evaluative_score, passed, paid_by_user_id) "
            "VALUES (:e, :b, 2, 'exemplos', 0.3, false, :u)"
        ), {"e": scenario["enrollment"], "b": scenario["block"], "u": scenario["educator"]})
    yield scenario


@pytest.fixture
def scenario_passed(scenario):
    """Extends scenario: 1 block_profile (Alta) + 1 passed attempt → 'ok'."""
    with engine.begin() as conn:
        conn.execute(text(
            "INSERT INTO block_profiles (enrollment_id, block_id, band, diagnostic_score) "
            "VALUES (:e, :b, 'alta', 0.9)"
        ), {"e": scenario["enrollment"], "b": scenario["block"]})
        conn.execute(text(
            "INSERT INTO attempts (enrollment_id, block_id, cycle_number, approach_description, "
            "evaluative_score, passed, paid_by_user_id) "
            "VALUES (:e, :b, 1, 'direto', 0.8, true, :u)"
        ), {"e": scenario["enrollment"], "b": scenario["block"], "u": scenario["educator"]})
    yield scenario


# --- service ---

def test_class_stats_returns_path_for_educator(scenario_progress):
    from services.monitor_service import class_stats
    result = class_stats(scenario_progress["educator"])
    path = next((p for p in result["stats"] if p["path_id"] == scenario_progress["path"]), None)
    assert path is not None
    assert path["learner_count"] == 1


def test_class_stats_band_distribution(scenario_progress):
    from services.monitor_service import class_stats
    result = class_stats(scenario_progress["educator"])
    path = next(p for p in result["stats"] if p["path_id"] == scenario_progress["path"])
    block = next(b for b in path["blocks"] if b["block_id"] == scenario_progress["block"])
    assert block["bands"]["dificuldade"] == 1
    assert block["bands"]["alta"] == 0
    assert block["attention_count"] == 1


def test_class_stats_learner_attention(scenario_progress):
    from services.monitor_service import class_stats
    result = class_stats(scenario_progress["educator"])
    path = next(p for p in result["stats"] if p["path_id"] == scenario_progress["path"])
    learner = next(l for l in path["learners"] if l["learner_id"] == scenario_progress["learner"])
    assert learner["status"] == "attention"


def test_class_stats_learner_ok_when_passed(scenario_passed):
    from services.monitor_service import class_stats
    result = class_stats(scenario_passed["educator"])
    path = next(p for p in result["stats"] if p["path_id"] == scenario_passed["path"])
    learner = next(l for l in path["learners"] if l["learner_id"] == scenario_passed["learner"])
    assert learner["status"] == "ok"
    assert learner["blocks_passed"] == 1


def test_class_stats_empty_for_unknown_educator():
    from services.monitor_service import class_stats
    assert class_stats(999999)["stats"] == []


# --- endpoint ---

def test_class_stats_endpoint_200(scenario_progress):
    r = client.get("/api/my/class-stats", headers=_auth(_educator_token(scenario_progress)))
    assert r.status_code == 200
    body = r.json()
    assert "stats" in body
    assert any(p["path_id"] == scenario_progress["path"] for p in body["stats"])


def test_class_stats_endpoint_structure(scenario_progress):
    r = client.get("/api/my/class-stats", headers=_auth(_educator_token(scenario_progress)))
    path = next(p for p in r.json()["stats"] if p["path_id"] == scenario_progress["path"])
    assert "blocks" in path and "learners" in path
    block = path["blocks"][0]
    assert all(k in block for k in ("block_id", "title", "bands", "passed", "attention_count"))
    learner = path["learners"][0]
    assert all(k in learner for k in ("learner_id", "email", "status", "blocks_passed", "blocks_total"))


def test_class_stats_endpoint_requires_educator(scenario):
    r = client.get("/api/my/class-stats", headers=_auth(_learner_token(scenario)))
    assert r.status_code == 403


def test_class_stats_endpoint_requires_auth():
    assert client.get("/api/my/class-stats").status_code == 401


# --- #15/#21 trail drill-down: per-attempt, question-by-question breakdown ---

def test_path_attempt_detail_breaks_down_questions(scenario):
    from services.runtime_service import submit_diagnostic, submit_evaluative
    from services.monitor_service import path_attempt_detail
    submit_diagnostic(scenario["enrollment"], scenario["block"], [3, 3, 3, 3])  # dificuldade
    # evaluative key is [0]*10: mark one correct, one wrong, one blank, rest correct
    selected = [0, 1, None] + [0] * 7
    submit_evaluative(scenario["enrollment"], scenario["block"], selected)
    detail = path_attempt_detail(scenario["path"])
    learner = next(l for l in detail["learners"] if l["learner_id"] == scenario["learner"])
    att = learner["blocks"][0]["attempts"][-1]
    assert att["correct"] == 8 and att["incorrect"] == 1 and att["blank"] == 1
    assert att["questions"][2]["status"] == "blank"
    assert att["questions"][1]["status"] == "incorrect"


def test_path_detail_endpoint_requires_owner(scenario):
    intruder = create_access_token({"id": 999999, "role": "educator", "email": "x@x"})
    r = client.get(f"/api/my/paths/{scenario['path']}/detail", headers=_auth(intruder))
    assert r.status_code == 403
