"""Kahoot-like access codes + join-by-code (#21 sharing)."""
from fastapi.testclient import TestClient
from sqlalchemy import text

from main import app
from services.auth import create_access_token
from services.db import engine

client = TestClient(app)


def _auth(t):
    return {"Authorization": f"Bearer {t}"}


def _ed(scenario):
    return create_access_token({"id": scenario["educator"], "role": "educator", "email": "e@e"})


def _learner_token(uid):
    return create_access_token({"id": uid, "role": "learner", "email": "l@l"})


# --- service ---

def test_ensure_class_with_code_is_idempotent(scenario):
    from services import class_service
    a = class_service.ensure_class_with_code(scenario["path"], scenario["educator"])
    b = class_service.ensure_class_with_code(scenario["path"], scenario["educator"])
    assert a["access_code"] and len(a["access_code"]) == 6
    assert a["access_code"] == b["access_code"]  # not regenerated


def test_join_by_code_enrolls_learner(scenario):
    from services import class_service
    code = class_service.ensure_class_with_code(scenario["path"], scenario["educator"])["access_code"]
    # a fresh learner
    with engine.begin() as c:
        lid = c.execute(text(
            "INSERT INTO users (username,email,password_hash,role) VALUES ('J','joincode@test.local','x','learner') RETURNING id")).scalar()
    try:
        out = class_service.join_by_code(lid, code.lower())  # case-insensitive
        assert out["path_id"] == scenario["path"]
        with engine.connect() as c:
            n = c.execute(text("SELECT count(*) FROM enrollments WHERE learner_id=:u"), {"u": lid}).scalar()
        assert n == 1
        # idempotent: joining again doesn't duplicate
        class_service.join_by_code(lid, code)
        with engine.connect() as c:
            n2 = c.execute(text("SELECT count(*) FROM enrollments WHERE learner_id=:u"), {"u": lid}).scalar()
        assert n2 == 1
    finally:
        with engine.begin() as c:
            c.execute(text("DELETE FROM enrollments WHERE learner_id=:u"), {"u": lid})
            c.execute(text("DELETE FROM users WHERE id=:u"), {"u": lid})


def test_join_bad_code_errors(scenario):
    from services import class_service
    assert class_service.join_by_code(scenario["learner"], "ZZZZZZ").get("error")


# --- endpoints ---

def test_publish_returns_access_code(scenario):
    r = client.post(f"/api/paths/{scenario['path']}/publish", headers=_auth(_ed(scenario)))
    assert r.status_code == 200
    assert r.json().get("access_code")


def test_share_endpoint_returns_code(scenario):
    r = client.get(f"/api/paths/{scenario['path']}/share", headers=_auth(_ed(scenario)))
    assert r.status_code == 200
    assert r.json()["access_code"]


def test_join_endpoint_learner_only(scenario):
    code = client.get(f"/api/paths/{scenario['path']}/share", headers=_auth(_ed(scenario))).json()["access_code"]
    # educator cannot join
    assert client.post("/api/join", json={"code": code}, headers=_auth(_ed(scenario))).status_code == 403
    # learner joins
    tok = _learner_token(scenario["learner"])
    r = client.post("/api/join", json={"code": code}, headers=_auth(tok))
    assert r.status_code == 200 and r.json()["path_id"] == scenario["path"]


def test_join_endpoint_bad_code_404(scenario):
    tok = _learner_token(scenario["learner"])
    assert client.post("/api/join", json={"code": "BADBAD"}, headers=_auth(tok)).status_code == 404
