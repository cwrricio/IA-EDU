"""Educator block editing (#21 Canva-like editor): read a Block's slides and save
edited title/body (the Base Version). Educator-only + ownership-enforced."""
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


def test_get_block_slides_for_owner(scenario):
    r = client.get(f"/api/blocks/{scenario['block']}", headers=_auth(_ed(scenario)))
    assert r.status_code == 200
    body = r.json()
    assert body["block"]["id"] == scenario["block"]
    assert len(body["slides"]) >= 1
    assert "sort_order" in body["slides"][0]


def test_put_block_slides_saves_title_and_body(scenario):
    got = client.get(f"/api/blocks/{scenario['block']}", headers=_auth(_ed(scenario))).json()
    slide_id = got["slides"][0]["id"]

    r = client.put(f"/api/blocks/{scenario['block']}/slides",
                   json={"slides": [{"id": slide_id, "title": "Novo título", "body": "Novo corpo"}]},
                   headers=_auth(_ed(scenario)))
    assert r.status_code == 200

    with engine.connect() as c:
        row = c.execute(text("SELECT title, body FROM slides WHERE id=:s"), {"s": slide_id}).mappings().first()
    assert row["title"] == "Novo título" and row["body"] == "Novo corpo"


def test_block_edit_requires_owner(scenario):
    intruder = create_access_token({"id": 999999, "role": "educator", "email": "x@x"})
    assert client.get(f"/api/blocks/{scenario['block']}", headers=_auth(intruder)).status_code == 403


def test_block_edit_requires_educator(scenario):
    learner = create_access_token({"id": scenario["learner"], "role": "learner", "email": "l@l"})
    assert client.get(f"/api/blocks/{scenario['block']}", headers=_auth(learner)).status_code == 403
