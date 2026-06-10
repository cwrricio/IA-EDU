"""Self-service profile, avatar, notifications, learner performance (#profile)."""
from fastapi.testclient import TestClient
from sqlalchemy import text

from main import app
from services.auth import create_access_token
from services.db import engine

client = TestClient(app)


def _auth(t):
    return {"Authorization": f"Bearer {t}"}


def _ed(s):
    return create_access_token({"id": s["educator"], "role": "educator", "email": "e@e"})


def _ln(s):
    return create_access_token({"id": s["learner"], "role": "learner", "email": "l@l"})


# --- profile ---

def test_get_profile(scenario):
    r = client.get("/api/me/profile", headers=_auth(_ed(scenario)))
    assert r.status_code == 200
    body = r.json()
    assert body["id"] == scenario["educator"]
    assert "avatar_url" in body and "bio" in body


def test_update_profile_name_and_bio(scenario):
    r = client.patch("/api/me/profile", json={"username": "Prof. Nova", "bio": "Ensino redes."}, headers=_auth(_ed(scenario)))
    assert r.status_code == 200
    assert r.json()["username"] == "Prof. Nova"
    assert r.json()["bio"] == "Ensino redes."


def test_upload_avatar(scenario):
    r = client.post("/api/me/avatar", files={"file": ("a.png", b"\x89PNG", "image/png")}, headers=_auth(_ln(scenario)))
    assert r.status_code == 200 and r.json()["avatar_url"]
    with engine.connect() as c:
        key = c.execute(text("SELECT avatar_key FROM users WHERE id=:i"), {"i": scenario["learner"]}).scalar()
    assert key and "images/" in key


def test_profile_requires_auth():
    assert client.get("/api/me/profile").status_code == 401


# --- notifications ---

def test_notifications_list_and_read(scenario):
    from services import notification_service
    notification_service.notify(scenario["learner"], "test", "Olá", "corpo", link="/x")
    r = client.get("/api/me/notifications", headers=_auth(_ln(scenario)))
    assert r.status_code == 200
    body = r.json()
    assert body["unread"] >= 1
    assert any(n["title"] == "Olá" for n in body["items"])
    nid = body["items"][0]["id"]
    rr = client.post("/api/me/notifications/read", json={"id": nid}, headers=_auth(_ln(scenario)))
    assert rr.status_code == 200 and rr.json()["marked"] == 1


def test_notifications_scoped_to_user(scenario):
    from services import notification_service
    notification_service.notify(scenario["educator"], "test", "Só do prof")
    # learner must not see the educator's notification
    body = client.get("/api/me/notifications", headers=_auth(_ln(scenario))).json()
    assert all(n["title"] != "Só do prof" for n in body["items"])


# --- learner performance ---

def test_learner_performance(scenario):
    with engine.begin() as c:
        c.execute(text(
            "INSERT INTO attempts (enrollment_id, block_id, cycle_number, evaluative_score, passed, paid_by_user_id) "
            "VALUES (:e,:b,0,0.8,true,:u)"),
            {"e": scenario["enrollment"], "b": scenario["block"], "u": scenario["educator"]})
    r = client.get("/api/me/performance", headers=_auth(_ln(scenario)))
    assert r.status_code == 200
    body = r.json()
    trail = next(t for t in body["trails"] if t["path_id"] == scenario["path"])
    blk = next(b for b in trail["blocks"] if b["block_id"] == scenario["block"])
    assert blk["passed"] is True
    assert body["totals"]["passed"] >= 1


def test_performance_requires_learner(scenario):
    assert client.get("/api/me/performance", headers=_auth(_ed(scenario))).status_code == 403
