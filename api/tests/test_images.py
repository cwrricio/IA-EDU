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


# --- image upload (drag-and-drop in the editor) ---

def test_upload_slide_image_endpoint(scenario):
    slide_id = _content_slide_id(scenario)
    r = client.post(f"/api/slides/{slide_id}/image/upload",
                    files={"file": ("foto.png", b"\x89PNG raw bytes", "image/png")},
                    headers=_auth(_ed(scenario)))
    assert r.status_code == 200
    body = r.json()
    assert "image_id" in body and body["url"]
    with engine.connect() as c:
        row = c.execute(text("SELECT ai_generated, created_by FROM images WHERE id=:i"),
                        {"i": body["image_id"]}).mappings().first()
    assert row["ai_generated"] is False  # uploaded, not AI-generated
    assert row["created_by"] == scenario["educator"]


def test_upload_slide_image_requires_owner(scenario):
    slide_id = _content_slide_id(scenario)
    intruder = create_access_token({"id": 999999, "role": "educator", "email": "x@x"})
    r = client.post(f"/api/slides/{slide_id}/image/upload",
                    files={"file": ("f.png", b"x", "image/png")}, headers=_auth(intruder))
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


# --- #12 educator image policy on regeneration ---

def test_regen_image_policy_on_generates(scenario):
    """Pref ON -> generate one image on the educator key and embed it in the snapshot."""
    import asyncio
    from services import image_service, keys_service
    keys_service.set_image_prefs(scenario["educator"], True)

    async def _fake_gen(prompt, educator_id):
        return b"\x89PNG regen", "image/png"

    block = {"problematizacao": {"titulo": "Vazamento de dados"}, "conteudo": []}
    out = asyncio.run(image_service.apply_regen_image_policy(
        block, scenario["block"], scenario["educator"], generate_fn=_fake_gen))
    assert out["images"] and out["images"][0]["url"]
    # the generated image must be persisted as ai_generated by this educator
    with engine.connect() as c:
        row = c.execute(text("SELECT ai_generated, created_by FROM images WHERE id=:i"),
                        {"i": out["images"][0]["image_id"]}).mappings().first()
    assert row["ai_generated"] is True and row["created_by"] == scenario["educator"]


def test_regen_image_policy_off_reuses_base_and_generates_none(scenario):
    """Pref OFF (default) -> reuse Base Version refs, generate nothing."""
    import asyncio
    from services import image_service, keys_service
    keys_service.set_image_prefs(scenario["educator"], False)
    # attach a base-version image so there's something to reuse
    base = image_service.attach_image(_content_slide_id(scenario), b"png", "base img",
                                      educator_id=scenario["educator"])
    calls = {"n": 0}

    async def _fake_gen(prompt, educator_id):
        calls["n"] += 1
        return b"x", "image/png"

    block = {"problematizacao": {"titulo": "x"}}
    out = asyncio.run(image_service.apply_regen_image_policy(
        block, scenario["block"], scenario["educator"], generate_fn=_fake_gen))
    assert calls["n"] == 0  # generated nothing
    assert any(im["image_id"] == base["image_id"] for im in out["images"])
