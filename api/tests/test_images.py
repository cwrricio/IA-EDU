"""Authoring image generation (#9) + runtime image policy (#12). The DALL-E call is
injected (offline); the deterministic attach/retrieve/ownership is exercised for real."""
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


def _content_slide_id(scenario):
    with engine.connect() as c:
        return c.execute(text(
            "SELECT id FROM slides WHERE block_id=:b AND stage_type='quiz_diagnostico' LIMIT 1"
        ), {"b": scenario["block"]}).scalar()


# --- service: deterministic attach ---

def test_attach_image_creates_rows(scenario):
    from services import image_service
    slide_id = _content_slide_id(scenario)
    out = image_service.attach_image(slide_id, b"\x89PNG fake bytes", "alt do teste",
                                     educator_id=scenario["educator"])
    assert "image_id" in out
    with engine.connect() as c:
        img = c.execute(text("SELECT storage_ref, ai_generated, created_by, alt_text FROM images WHERE id=:i"),
                        {"i": out["image_id"]}).mappings().first()
        link = c.execute(text("SELECT slide_id FROM slide_images WHERE image_id=:i"),
                         {"i": out["image_id"]}).scalar()
    assert img["ai_generated"] is True
    assert img["created_by"] == scenario["educator"]
    assert img["alt_text"] == "alt do teste"
    assert "images/" in img["storage_ref"]
    assert link == slide_id


# --- endpoint: generate (LLM injected) ---

def _fake_generator_override():
    from controllers.authoring import get_image_generator

    async def _fake(prompt, educator_id):
        return b"\x89PNG generated", "image/png"
    app.dependency_overrides[get_image_generator] = lambda: _fake


def _clear():
    from controllers.authoring import get_image_generator
    app.dependency_overrides.pop(get_image_generator, None)


def test_generate_slide_image_endpoint(scenario):
    _fake_generator_override()
    try:
        slide_id = _content_slide_id(scenario)
        r = client.post(f"/api/slides/{slide_id}/image",
                        json={"prompt": "uma rede de computadores"}, headers=_auth(_ed(scenario)))
        assert r.status_code == 200
        assert "image_id" in r.json()
    finally:
        _clear()


def test_generate_slide_image_requires_owner(scenario):
    _fake_generator_override()
    try:
        slide_id = _content_slide_id(scenario)
        intruder = create_access_token({"id": 999999, "role": "educator", "email": "x@x"})
        r = client.post(f"/api/slides/{slide_id}/image",
                        json={"prompt": "x"}, headers=_auth(intruder))
        assert r.status_code == 403
    finally:
        _clear()


def test_generate_slide_image_requires_educator(scenario):
    learner = create_access_token({"id": scenario["learner"], "role": "learner", "email": "l@l"})
    slide_id = _content_slide_id(scenario)
    r = client.post(f"/api/slides/{slide_id}/image", json={"prompt": "x"}, headers=_auth(learner))
    assert r.status_code == 403


# --- images surface in the educator block view ---

def test_block_slides_include_images(scenario):
    from services import image_service
    slide_id = _content_slide_id(scenario)
    image_service.attach_image(slide_id, b"png", "diagrama", educator_id=scenario["educator"])
    got = client.get(f"/api/blocks/{scenario['block']}", headers=_auth(_ed(scenario))).json()
    slide = next(s for s in got["slides"] if s["id"] == slide_id)
    assert slide.get("images")
    assert slide["images"][0]["alt_text"] == "diagrama"
    assert slide["images"][0]["url"]
