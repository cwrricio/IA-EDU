"""Learners can archive a trail (#6): archiving hides it from the default list, the
learner can list archived ones and unarchive. Per-learner only — never affects others.
Identity from the JWT (ADR-0013)."""
from fastapi.testclient import TestClient

from main import app
from services.auth import create_access_token

client = TestClient(app)


def _auth(tok):
    return {"Authorization": f"Bearer {tok}"}


def _learner_token(scenario):
    return create_access_token({"id": scenario["learner"], "role": "learner", "email": "t_runtime@test.local"})


def _other_learner_token():
    return create_access_token({"id": 1234567, "role": "learner", "email": "other@test.local"})


def test_archive_hides_enrollment_from_default_list(scenario):
    tok = _learner_token(scenario)
    # present by default
    r = client.get("/api/my/enrollments", headers=_auth(tok))
    assert any(e["enrollment_id"] == scenario["enrollment"] for e in r.json()["enrollments"])

    # archive it
    r = client.put(f"/api/enrollments/{scenario['enrollment']}/archive",
                   json={"archived": True}, headers=_auth(tok))
    assert r.status_code == 200

    # gone from the default list
    r = client.get("/api/my/enrollments", headers=_auth(tok))
    assert not any(e["enrollment_id"] == scenario["enrollment"] for e in r.json()["enrollments"])

    # visible when explicitly requesting archived
    r = client.get("/api/my/enrollments?archived=true", headers=_auth(tok))
    assert any(e["enrollment_id"] == scenario["enrollment"] for e in r.json()["enrollments"])


def test_unarchive_restores_enrollment(scenario):
    tok = _learner_token(scenario)
    client.put(f"/api/enrollments/{scenario['enrollment']}/archive", json={"archived": True}, headers=_auth(tok))
    r = client.put(f"/api/enrollments/{scenario['enrollment']}/archive", json={"archived": False}, headers=_auth(tok))
    assert r.status_code == 200
    r = client.get("/api/my/enrollments", headers=_auth(tok))
    assert any(e["enrollment_id"] == scenario["enrollment"] for e in r.json()["enrollments"])


def test_cannot_archive_someone_elses_enrollment(scenario):
    r = client.put(f"/api/enrollments/{scenario['enrollment']}/archive",
                   json={"archived": True}, headers=_auth(_other_learner_token()))
    assert r.status_code in (403, 404)
