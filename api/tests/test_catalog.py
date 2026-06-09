"""Catalog read endpoints (#19): an educator's own Paths, and a learner's enrolled
Paths — from Postgres (new model), identity from the JWT. Integration via TestClient."""
from fastapi.testclient import TestClient

from main import app
from services.auth import create_access_token

client = TestClient(app)


def _auth(tok):
    return {"Authorization": f"Bearer {tok}"}


def _educator_token(scenario):
    return create_access_token({"id": scenario["educator"], "role": "educator", "email": "e_runtime@test.local"})


def _learner_token(scenario):
    return create_access_token({"id": scenario["learner"], "role": "learner", "email": "t_runtime@test.local"})


# --- service layer ---

def test_educator_paths_lists_owned_paths_with_counts(scenario):
    from services.catalog_service import educator_paths
    mine = [r for r in educator_paths(scenario["educator"]) if r["id"] == scenario["path"]]
    assert len(mine) == 1
    assert mine[0]["course_title"] == "TestCourse"
    assert mine[0]["block_count"] == 1


def test_learner_paths_lists_enrolled(scenario):
    from services.catalog_service import learner_paths
    mine = [r for r in learner_paths(scenario["learner"]) if r["path_id"] == scenario["path"]]
    assert len(mine) == 1
    assert mine[0]["enrollment_id"] == scenario["enrollment"]


# --- endpoints ---

def test_my_paths_endpoint_returns_educator_paths(scenario):
    r = client.get("/api/my/paths", headers=_auth(_educator_token(scenario)))
    assert r.status_code == 200
    assert any(p["id"] == scenario["path"] for p in r.json()["paths"])


def test_my_paths_endpoint_requires_educator(scenario):
    r = client.get("/api/my/paths", headers=_auth(_learner_token(scenario)))
    assert r.status_code == 403


def test_my_enrollments_endpoint_returns_learner_paths(scenario):
    r = client.get("/api/my/enrollments", headers=_auth(_learner_token(scenario)))
    assert r.status_code == 200
    assert any(p["enrollment_id"] == scenario["enrollment"] for p in r.json()["enrollments"])


def test_my_paths_endpoint_requires_auth(scenario):
    assert client.get("/api/my/paths").status_code == 401
