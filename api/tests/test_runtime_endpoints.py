"""Runtime HTTP endpoints (#10/#11 at the HTTP boundary + #4 enforcement):
expose the adaptive runtime, deriving the learner identity from the JWT (never the
body) and enforcing that the enrollment belongs to the caller (ADR-0013)."""
import pytest
from fastapi.testclient import TestClient

from main import app
from services.auth import create_access_token
from controllers.runtime import get_regenerator

client = TestClient(app)


def _learner_token(scenario):
    return create_access_token(
        {"id": scenario["learner"], "role": "learner", "email": "t_runtime@test.local"})


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_diagnostic_endpoint_bands_and_routes(scenario):
    r = client.post(
        f"/api/enrollments/{scenario['enrollment']}/blocks/{scenario['block']}/diagnostic",
        json={"selected": [0, 1, 2, 3]},  # all correct -> alta
        headers=_auth(_learner_token(scenario)),
    )
    assert r.status_code == 200
    body = r.json()
    assert body["profile"] == "alta"
    assert body["route"] == "skip"


def test_evaluative_endpoint_passes(scenario):
    token = _learner_token(scenario)
    client.post(
        f"/api/enrollments/{scenario['enrollment']}/blocks/{scenario['block']}/diagnostic",
        json={"selected": [3, 3, 3, 3]},  # dificuldade -> traverses the Block
        headers=_auth(token),
    )
    r = client.post(
        f"/api/enrollments/{scenario['enrollment']}/blocks/{scenario['block']}/evaluative",
        json={"selected": [0] * 10},  # all correct -> pass
        headers=_auth(token),
    )
    assert r.status_code == 200
    body = r.json()
    assert body["passed"] is True
    assert body["state"] == "passed"


def test_endpoint_requires_authentication(scenario):
    r = client.post(
        f"/api/enrollments/{scenario['enrollment']}/blocks/{scenario['block']}/diagnostic",
        json={"selected": [0, 1, 2, 3]},
    )
    assert r.status_code == 401


def test_endpoint_rejects_non_owner(scenario):
    # a learner who does not own this enrollment must not drive it (ADR-0013 ownership)
    intruder = create_access_token({"id": 999999, "role": "learner", "email": "x@x"})
    r = client.post(
        f"/api/enrollments/{scenario['enrollment']}/blocks/{scenario['block']}/diagnostic",
        json={"selected": [0, 1, 2, 3]},
        headers=_auth(intruder),
    )
    assert r.status_code == 403


@pytest.fixture
def fake_llm_regen():
    """Override the regenerator dependency so the endpoint never calls real OpenAI.
    Captures who the cost is attributed to (must be the educator, ADR-0011)."""
    seen = {}

    async def _regen(enrollment_id, block_id, educator_id):
        seen["educator_id"] = educator_id
        return {"approach": "mundo-real", "block": {"conteudo": [{"titulo": "Novo"}]}}

    app.dependency_overrides[get_regenerator] = lambda: _regen
    yield seen
    app.dependency_overrides.pop(get_regenerator, None)


def _fail_evaluative(scenario, token):
    client.post(
        f"/api/enrollments/{scenario['enrollment']}/blocks/{scenario['block']}/diagnostic",
        json={"selected": [3, 3, 3, 3]}, headers=_auth(token))
    client.post(
        f"/api/enrollments/{scenario['enrollment']}/blocks/{scenario['block']}/evaluative",
        json={"selected": [1] * 10}, headers=_auth(token))  # fail -> regenerating


def test_regenerate_endpoint_uses_educator_key_and_reopens(scenario, fake_llm_regen):
    token = _learner_token(scenario)
    _fail_evaluative(scenario, token)

    r = client.post(
        f"/api/enrollments/{scenario['enrollment']}/blocks/{scenario['block']}/regenerate",
        headers=_auth(token),
    )
    assert r.status_code == 200
    assert r.json()["state"] == "awaiting_evaluative"
    # the regeneration was charged to the educator who owns the path (not the learner)
    assert fake_llm_regen["educator_id"] == scenario["educator"]


def test_regenerate_endpoint_requires_auth(scenario, fake_llm_regen):
    r = client.post(
        f"/api/enrollments/{scenario['enrollment']}/blocks/{scenario['block']}/regenerate")
    assert r.status_code == 401


def test_regenerate_endpoint_rejects_non_owner(scenario, fake_llm_regen):
    intruder = create_access_token({"id": 999999, "role": "learner", "email": "x@x"})
    r = client.post(
        f"/api/enrollments/{scenario['enrollment']}/blocks/{scenario['block']}/regenerate",
        headers=_auth(intruder),
    )
    assert r.status_code == 403


def test_get_block_endpoint_returns_playable_block_without_answers(scenario):
    import json
    token = _learner_token(scenario)
    r = client.get(
        f"/api/enrollments/{scenario['enrollment']}/blocks/{scenario['block']}",
        headers=_auth(token),
    )
    assert r.status_code == 200
    body = r.json()
    assert body["block"]["id"] == scenario["block"]
    assert body["stages"]
    assert "answer_index" not in json.dumps(body)   # the key never crosses the wire


def test_get_block_endpoint_requires_auth(scenario):
    r = client.get(f"/api/enrollments/{scenario['enrollment']}/blocks/{scenario['block']}")
    assert r.status_code == 401


def test_get_block_endpoint_rejects_non_owner(scenario):
    intruder = create_access_token({"id": 999999, "role": "learner", "email": "x@x"})
    r = client.get(
        f"/api/enrollments/{scenario['enrollment']}/blocks/{scenario['block']}",
        headers=_auth(intruder),
    )
    assert r.status_code == 403
