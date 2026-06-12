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


def test_upload_links_image_to_slide_and_detach_unlinks(scenario):
    """Uploads are LINKED to the slide (structured editor has no freeform layout), and
    DELETE /slides/{id}/images/{image_id} unlinks them."""
    slide_id = _content_slide_id(scenario)
    up = client.post(f"/api/slides/{slide_id}/image/upload",
                     files={"file": ("foto.png", b"\x89PNG raw", "image/png")},
                     headers=_auth(_ed(scenario))).json()
    with engine.connect() as c:
        linked = c.execute(text("SELECT 1 FROM slide_images WHERE slide_id=:s AND image_id=:i"),
                           {"s": slide_id, "i": up["image_id"]}).scalar()
    assert linked == 1

    r = client.delete(f"/api/slides/{slide_id}/images/{up['image_id']}", headers=_auth(_ed(scenario)))
    assert r.status_code == 200 and r.json()["detached"] is True
    with engine.connect() as c:
        linked = c.execute(text("SELECT 1 FROM slide_images WHERE slide_id=:s AND image_id=:i"),
                           {"s": slide_id, "i": up["image_id"]}).scalar()
    assert linked is None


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


# --- #3: layout image URLs are re-signed on read (presigned URLs expire) ---

def _first_slide_id(scenario):
    with engine.connect() as c:
        return c.execute(text("SELECT id FROM slides WHERE block_id=:b ORDER BY sort_order LIMIT 1"),
                         {"b": scenario["block"]}).scalar()


def test_editor_layout_image_url_resigned_on_read(scenario):
    """An editor-uploaded image referenced in layout JSON gets a fresh URL on read (#3)."""
    from services import image_service
    from services.authoring_service import save_block_slides
    up = image_service.store_image(b"\x89PNG", "manual", educator_id=scenario["educator"], ai_generated=False)
    slide_id = _first_slide_id(scenario)
    layout = {"version": 1, "background": "#fff", "elements": [
        {"id": "e1", "type": "image", "x": 0, "y": 0, "w": 100, "h": 100, "url": "", "image_id": up["image_id"]}]}
    save_block_slides(scenario["block"], [{"id": slide_id, "layout": layout}])
    got = client.get(f"/api/blocks/{scenario['block']}", headers=_auth(_ed(scenario))).json()
    slide = next(s for s in got["slides"] if s["id"] == slide_id)
    el = next(e for e in slide["layout"]["elements"] if e.get("type") == "image")
    assert el["url"]  # re-signed (was empty in stored JSON)


def test_learner_layout_image_url_resigned_on_read(scenario):
    """The learner view also re-signs layout image URLs so manual images show (#3)."""
    from services import image_service
    from services.authoring_service import save_block_slides
    from services.runtime_service import get_block_for_learner
    up = image_service.store_image(b"\x89PNG", "manual", educator_id=scenario["educator"], ai_generated=False)
    slide_id = _first_slide_id(scenario)
    save_block_slides(scenario["block"], [{"id": slide_id, "layout": {"elements": [
        {"id": "e1", "type": "image", "url": "", "image_id": up["image_id"]}]}}])
    view = get_block_for_learner(scenario["enrollment"], scenario["block"])
    stage = next(s for s in view["stages"] if (s.get("layout") or {}).get("elements"))
    el = next(e for e in stage["layout"]["elements"] if e.get("type") == "image")
    assert el["url"]


# --- #3: AI image generation during block authoring (educator policy ON) ---

class _FakeAuthoringLLM:
    async def generate_block(self, title, objs, ctx):
        return {
            "problematizacao": {"titulo": "Situação X", "conteudo": "c"},
            "objetivos": {"titulo": "Objetivos", "objetivos": ["a"]},
            "diagnostico": {"titulo": "D", "perguntas": [{"pergunta": "q", "alternativas": ["a", "b"], "resposta": 0}]},
            "conteudo": [{"titulo": "C1", "paragrafo": "p"}],
            "block_recap": {"titulo": "R", "conteudo": "r"},
            "avaliativo": {"titulo": "A", "perguntas": [{"pergunta": "q", "alternativas": ["a", "b"], "resposta": 0}]},
            "block_summary": {"titulo": "S", "conteudo": "s"},
        }


def test_generate_blocks_attaches_ai_image_when_policy_on(scenario):
    import asyncio
    from services import authoring_service, keys_service
    keys_service.set_image_prefs(scenario["educator"], True)
    with engine.begin() as c:
        c.execute(text("INSERT INTO summary_topics (learning_path_id, sort_order, title) VALUES (:p,0,'Tópico X')"),
                  {"p": scenario["path"]})
    calls = {"n": 0}

    async def fake_img(prompt, eid):
        calls["n"] += 1
        return b"\x89PNG", "image/png"

    res = asyncio.run(authoring_service.generate_path_blocks(
        scenario["path"], _FakeAuthoringLLM(), image_gen=fake_img))
    assert res["blocks_created"] == 1
    assert calls["n"] == 1  # one illustration generated
    with engine.connect() as c:
        cnt = c.execute(text("SELECT count(*) FROM images WHERE created_by=:u AND ai_generated=true"),
                        {"u": scenario["educator"]}).scalar()
    assert cnt >= 1


def test_generate_blocks_reports_image_failures(scenario):
    """Reliability (#3): a failing image generation is REPORTED, not silently swallowed."""
    import asyncio
    from services import authoring_service, keys_service
    keys_service.set_image_prefs(scenario["educator"], True)
    with engine.begin() as c:
        c.execute(text("INSERT INTO summary_topics (learning_path_id, sort_order, title) VALUES (:p,0,'Tópico Z')"),
                  {"p": scenario["path"]})

    async def boom(prompt, eid):
        raise RuntimeError("chave de imagem inválida")

    res = asyncio.run(authoring_service.generate_path_blocks(
        scenario["path"], _FakeAuthoringLLM(), image_gen=boom))
    assert res["images"]["requested"] is True
    assert res["images"]["failed"] == 1 and res["images"]["generated"] == 0
    assert "chave de imagem inválida" in (res["images"]["error"] or "")


def test_generate_blocks_reports_image_success(scenario):
    import asyncio
    from services import authoring_service, keys_service
    keys_service.set_image_prefs(scenario["educator"], True)
    with engine.begin() as c:
        c.execute(text("INSERT INTO summary_topics (learning_path_id, sort_order, title) VALUES (:p,0,'Tópico W')"),
                  {"p": scenario["path"]})

    async def ok(prompt, eid):
        return b"\x89PNG", "image/png"

    res = asyncio.run(authoring_service.generate_path_blocks(
        scenario["path"], _FakeAuthoringLLM(), image_gen=ok))
    assert res["images"]["generated"] == 1 and res["images"]["failed"] == 0


def test_generate_blocks_skips_images_when_policy_off(scenario):
    import asyncio
    from services import authoring_service, keys_service
    keys_service.set_image_prefs(scenario["educator"], False)
    with engine.begin() as c:
        c.execute(text("INSERT INTO summary_topics (learning_path_id, sort_order, title) VALUES (:p,0,'Tópico Y')"),
                  {"p": scenario["path"]})
    calls = {"n": 0}

    async def fake_img(prompt, eid):
        calls["n"] += 1
        return b"x", "image/png"

    asyncio.run(authoring_service.generate_path_blocks(
        scenario["path"], _FakeAuthoringLLM(), image_gen=fake_img))
    assert calls["n"] == 0  # policy OFF -> no generation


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
