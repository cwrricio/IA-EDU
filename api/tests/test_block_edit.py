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


# --- #15 add / delete slides in the canvas ---

def test_add_and_delete_slide(scenario):
    before = client.get(f"/api/blocks/{scenario['block']}", headers=_auth(_ed(scenario))).json()
    n0 = len(before["slides"])
    added = client.post(f"/api/blocks/{scenario['block']}/slide", json={}, headers=_auth(_ed(scenario)))
    assert added.status_code == 200
    sid = added.json()["id"]
    after = client.get(f"/api/blocks/{scenario['block']}", headers=_auth(_ed(scenario))).json()
    assert len(after["slides"]) == n0 + 1
    deleted = client.delete(f"/api/slides/{sid}", headers=_auth(_ed(scenario)))
    assert deleted.status_code == 200
    final = client.get(f"/api/blocks/{scenario['block']}", headers=_auth(_ed(scenario))).json()
    assert len(final["slides"]) == n0


def test_add_slide_requires_owner(scenario):
    intruder = create_access_token({"id": 999999, "role": "educator", "email": "x@x"})
    r = client.post(f"/api/blocks/{scenario['block']}/slide", json={}, headers=_auth(intruder))
    assert r.status_code == 403


def test_put_block_slides_saves_callouts(scenario):
    """#15: editing the Revise/Aprofunde callouts on a content slide persists them."""
    sid = client.post(f"/api/blocks/{scenario['block']}/slide", json={}, headers=_auth(_ed(scenario))).json()["id"]
    callouts = [{"kind": "revise", "titulo": "Revise", "itens": ["a", "b"]},
                {"kind": "aprofunde", "titulo": "Aprofunde", "itens": ["c"]}]
    r = client.put(f"/api/blocks/{scenario['block']}/slides",
                   json={"slides": [{"id": sid, "callouts": callouts}]}, headers=_auth(_ed(scenario)))
    assert r.status_code == 200
    got = client.get(f"/api/blocks/{scenario['block']}", headers=_auth(_ed(scenario))).json()
    slide = next(s for s in got["slides"] if s["id"] == sid)
    assert slide["callouts"][0]["kind"] == "revise" and slide["callouts"][0]["itens"] == ["a", "b"]


# --- #8 full Canva editing: bullets + quiz questions ---

def test_get_block_slides_includes_quiz_with_answer_key(scenario):
    """The educator view DOES include answer_index (unlike the learner view)."""
    got = client.get(f"/api/blocks/{scenario['block']}", headers=_auth(_ed(scenario))).json()
    quiz_slides = [s for s in got["slides"] if s.get("quiz")]
    assert quiz_slides, "expected at least one quiz slide"
    q0 = quiz_slides[0]["quiz"]["questions"][0]
    assert "answer_index" in q0  # educator sees the key
    assert "alternatives" in q0 and len(q0["alternatives"]) == 4


def test_put_block_slides_saves_bullets(scenario):
    got = client.get(f"/api/blocks/{scenario['block']}", headers=_auth(_ed(scenario))).json()
    slide_id = got["slides"][0]["id"]
    r = client.put(f"/api/blocks/{scenario['block']}/slides",
                   json={"slides": [{"id": slide_id, "title": "T", "body": "B",
                                     "bullets": ["um", "dois", "três"]}]},
                   headers=_auth(_ed(scenario)))
    assert r.status_code == 200
    re_got = client.get(f"/api/blocks/{scenario['block']}", headers=_auth(_ed(scenario))).json()
    saved = next(s for s in re_got["slides"] if s["id"] == slide_id)
    assert saved["bullets"] == ["um", "dois", "três"]


def test_put_block_slides_saves_quiz_question_edits(scenario):
    got = client.get(f"/api/blocks/{scenario['block']}", headers=_auth(_ed(scenario))).json()
    quiz_slide = next(s for s in got["slides"] if s.get("quiz"))
    q = quiz_slide["quiz"]["questions"][0]
    payload = {
        "id": quiz_slide["id"],
        "title": quiz_slide["title"],
        "quiz": {"questions": [{
            "id": q["id"],
            "body": "Pergunta editada?",
            "answer_index": 2,
            "alternatives": [
                {"position": 0, "body": "alt0"}, {"position": 1, "body": "alt1"},
                {"position": 2, "body": "alt2-correta"}, {"position": 3, "body": "alt3"},
            ],
        }]},
    }
    r = client.put(f"/api/blocks/{scenario['block']}/slides",
                   json={"slides": [payload]}, headers=_auth(_ed(scenario)))
    assert r.status_code == 200
    with engine.connect() as c:
        row = c.execute(text("SELECT body, answer_index FROM questions WHERE id=:q"),
                        {"q": q["id"]}).mappings().first()
    assert row["body"] == "Pergunta editada?"
    assert row["answer_index"] == 2
    with engine.connect() as c:
        alt = c.execute(text("SELECT body FROM alternatives WHERE question_id=:q AND position=2"),
                        {"q": q["id"]}).scalar()
    assert alt == "alt2-correta"


def test_put_quiz_edit_rejects_non_owner(scenario):
    intruder = create_access_token({"id": 999999, "role": "educator", "email": "x@x"})
    r = client.put(f"/api/blocks/{scenario['block']}/slides",
                   json={"slides": [{"id": 1, "title": "x"}]}, headers=_auth(intruder))
    assert r.status_code == 403


# --- Canva layout (rich positioned/styled elements) ---

def test_put_and_get_slide_layout(scenario):
    got = client.get(f"/api/blocks/{scenario['block']}", headers=_auth(_ed(scenario))).json()
    slide_id = got["slides"][0]["id"]
    layout = {
        "version": 1, "background": "#0b1220",
        "elements": [
            {"id": "e1", "type": "heading", "x": 80, "y": 60, "w": 1120, "h": 120,
             "text": "Meu título", "fontSize": 54, "fontFamily": "Inter",
             "color": "#ffffff", "bold": True, "italic": False, "align": "left"},
            {"id": "e2", "type": "list", "x": 80, "y": 220, "w": 700, "h": 240,
             "items": ["um", "dois"], "fontSize": 26, "color": "#cbd5e1"},
        ],
    }
    r = client.put(f"/api/blocks/{scenario['block']}/slides",
                   json={"slides": [{"id": slide_id, "layout": layout}]},
                   headers=_auth(_ed(scenario)))
    assert r.status_code == 200
    re_got = client.get(f"/api/blocks/{scenario['block']}", headers=_auth(_ed(scenario))).json()
    saved = next(s for s in re_got["slides"] if s["id"] == slide_id)
    assert saved["layout"]["background"] == "#0b1220"
    assert saved["layout"]["elements"][0]["text"] == "Meu título"
    assert saved["layout"]["elements"][0]["bold"] is True
    assert saved["layout"]["elements"][1]["items"] == ["um", "dois"]
