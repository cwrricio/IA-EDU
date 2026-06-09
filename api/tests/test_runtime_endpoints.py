"""Runtime HTTP endpoints (#10/#11 at the HTTP boundary + #4 enforcement):
expose the adaptive runtime, deriving the learner identity from the JWT (never the
body) and enforcing that the enrollment belongs to the caller (ADR-0013)."""
from fastapi.testclient import TestClient

from main import app
from services.auth import create_access_token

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
