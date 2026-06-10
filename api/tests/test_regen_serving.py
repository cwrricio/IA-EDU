"""Serve the regenerated Attempt snapshot to the learner (#11 close-the-loop): after a
regeneration the learner sees the re-taught content and is scored against the SNAPSHOT's
answer key, not the Base Version. Answer keys never leak."""
import json

from fastapi.testclient import TestClient
from sqlalchemy import text

from main import app
from services.auth import create_access_token
from services.db import engine
from services import runtime_service

client = TestClient(app)


def _auth(t):
    return {"Authorization": f"Bearer {t}"}


def _learner(scenario):
    return create_access_token({"id": scenario["learner"], "role": "learner", "email": "t_runtime@test.local"})


def _snapshot_block(eval_key_value):
    """A self-contained block snapshot whose evaluative correct answer is `eval_key_value`."""
    return {
        "problematizacao": {"titulo": "REGEN PROB", "conteudo": "situação regenerada"},
        "objetivos": {"titulo": "Objetivos", "objetivos": ["o1"]},
        "diagnostico": {"titulo": "Diag", "perguntas": [
            {"pergunta": "d?", "alternativas": ["a", "b", "c", "d"], "resposta": 0}]},
        "conteudo": [{"titulo": "REGEN PAGE", "paragrafo": "conteúdo novo"}],
        "block_recap": {"titulo": "Recap", "conteudo": "r"},
        "avaliativo": {"titulo": "Aval", "perguntas": [
            {"pergunta": f"q{i}", "alternativas": ["a", "b", "c", "d"], "resposta": eval_key_value}
            for i in range(10)]},
        "block_summary": {"titulo": "Resumo", "conteudo": "fecha o arco"},
    }


def _regenerate_with(scenario, block):
    runtime_service.regenerate(
        scenario["enrollment"], scenario["block"],
        lambda _tried: {"approach": "analogias", "block": block},
        paid_by_user_id=scenario["educator"])


def test_learner_view_serves_snapshot_after_regen(scenario):
    _regenerate_with(scenario, _snapshot_block(1))
    view = runtime_service.get_block_for_learner(scenario["enrollment"], scenario["block"])
    assert view["regenerated"] is True
    prob = next(s for s in view["stages"] if s["stage_type"] == "problematizacao")
    assert prob["title"] == "REGEN PROB"
    page = next(s for s in view["stages"] if s["stage_type"] == "conteudo")
    assert page["title"] == "REGEN PAGE"


def test_snapshot_view_does_not_leak_answer_key(scenario):
    _regenerate_with(scenario, _snapshot_block(2))
    r = client.get(f"/api/enrollments/{scenario['enrollment']}/blocks/{scenario['block']}",
                   headers=_auth(_learner(scenario)))
    assert r.status_code == 200
    body = r.text
    assert "answer_index" not in body
    assert "resposta" not in body


def test_evaluative_scored_against_snapshot_key(scenario):
    """Snapshot correct answer is index 1; base key is [0]*10. Answering all 1s passes."""
    _regenerate_with(scenario, _snapshot_block(1))
    passed_payload = runtime_service.submit_evaluative(scenario["enrollment"], scenario["block"], [1] * 10)
    assert passed_payload["passed"] is True
    assert passed_payload["score"] == 100


def test_base_answers_fail_against_snapshot_key(scenario):
    """Base-version answers (all 0s) must FAIL when a snapshot with key=1 is active."""
    _regenerate_with(scenario, _snapshot_block(1))
    failed = runtime_service.submit_evaluative(scenario["enrollment"], scenario["block"], [0] * 10)
    assert failed["passed"] is False
    assert failed["score"] == 0


def test_no_snapshot_still_serves_base(scenario):
    """Without any regeneration, the Base Version is served (regenerated flag absent)."""
    view = runtime_service.get_block_for_learner(scenario["enrollment"], scenario["block"])
    assert not view.get("regenerated")
    assert any(s["stage_type"] == "quiz_avaliativo" for s in view["stages"])
