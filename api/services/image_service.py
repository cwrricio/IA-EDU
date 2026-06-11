"""Image generation + attachment (#9/#12). The DALL-E call runs on the Educator's
key (ADR-0011); the resulting bytes go to MinIO and are linked to a slide. The
deterministic attach (upload + DB rows) is separate from the LLM call so tests can
inject fake bytes and stay offline."""
from sqlalchemy import text

from services.db import engine
from services import storage_service


def attach_image(slide_id: int, raw: bytes, alt_text: str, educator_id: int,
                 content_type: str = "image/png", ai_generated: bool = True) -> dict:
    """Upload image bytes to MinIO and link a new images row to the slide. Deterministic."""
    key = storage_service.upload_image(raw, content_type)
    with engine.begin() as c:
        image_id = c.execute(text(
            "INSERT INTO images (storage_ref, alt_text, ai_generated, created_by) "
            "VALUES (:r,:a,:g,:u) RETURNING id"),
            {"r": key, "a": alt_text, "g": ai_generated, "u": educator_id}).scalar()
        order = c.execute(text(
            "SELECT COALESCE(MAX(sort_order)+1, 0) FROM slide_images WHERE slide_id=:s"),
            {"s": slide_id}).scalar()
        c.execute(text(
            "INSERT INTO slide_images (slide_id, image_id, sort_order) VALUES (:s,:i,:o)"),
            {"s": slide_id, "i": image_id, "o": order})
    return {"image_id": image_id, "storage_ref": key, "url": storage_service.presigned_url(key)}


def store_image(raw: bytes, alt_text: str, educator_id: int, content_type: str = "image/png",
                ai_generated: bool = True) -> dict:
    """Upload image bytes + insert an images row, WITHOUT linking to a slide. Used by
    regeneration (snapshot images) and by editor uploads (ai_generated=False)."""
    key = storage_service.upload_image(raw, content_type)
    with engine.begin() as c:
        image_id = c.execute(text(
            "INSERT INTO images (storage_ref, alt_text, ai_generated, created_by) "
            "VALUES (:r,:a,:g,:u) RETURNING id"),
            {"r": key, "a": alt_text, "g": ai_generated, "u": educator_id}).scalar()
    return {"image_id": image_id, "storage_ref": key, "url": storage_service.presigned_url(key)}


def base_version_image_refs(block_id: int) -> list[dict]:
    """Image references already attached to a Block's Base Version slides (for the OFF
    policy: reuse these, generate nothing)."""
    with engine.connect() as c:
        rows = c.execute(text(
            """SELECT DISTINCT i.id, i.storage_ref, i.alt_text
               FROM slide_images si
               JOIN slides s ON s.id = si.slide_id
               JOIN images i ON i.id = si.image_id
               WHERE s.block_id = :b"""), {"b": block_id}).mappings().all()
    return [{"image_id": r["id"], "alt_text": r["alt_text"],
             "url": storage_service.presigned_url(r["storage_ref"])} for r in rows]


async def apply_regen_image_policy(block: dict, block_id: int, educator_id: int,
                                   generate_fn=None) -> dict:
    """Apply the educator image policy (#12/ADR-0011) to a freshly regenerated Block.
    ON  -> generate one image on the educator's key (generate_fn), store in MinIO, embed.
    OFF -> reuse the Base Version image references, generate none.
    The Learner sets nothing and pays nothing. Returns the block dict with `block["images"]`."""
    from services.keys_service import get_image_prefs

    if get_image_prefs(educator_id):
        gen = generate_fn or generate_image_bytes
        topic = block.get("problematizacao", {}).get("titulo") or "ilustração do conteúdo"
        try:
            raw, content_type = await gen(f"Ilustração didática para: {topic}", educator_id)
            stored = store_image(raw, topic, educator_id, content_type)
            block["images"] = [stored]
        except Exception:
            block["images"] = base_version_image_refs(block_id)  # fail-safe: reuse base
    else:
        block["images"] = base_version_image_refs(block_id)
    return block


def resign(conn, image_id: int) -> str | None:
    """A fresh presigned URL for an image by id (presigned URLs expire — re-sign on read)."""
    ref = conn.execute(text("SELECT storage_ref FROM images WHERE id=:i"), {"i": image_id}).scalar()
    return storage_service.presigned_url(ref) if ref else None


def hydrate_layout_urls(conn, layout):
    """Re-sign image-element URLs in a slide `layout` from their image_id. The editor bakes
    a presigned URL into the layout JSON, and presigned URLs expire (1h, #3) — so refresh
    them on every read instead of trusting the stored URL. Mutates and returns the layout."""
    if not isinstance(layout, dict):
        return layout
    for el in layout.get("elements") or []:
        if isinstance(el, dict) and el.get("type") == "image" and el.get("image_id"):
            url = resign(conn, el["image_id"])
            if url:
                el["url"] = url
    return layout


def hydrate_image_list(conn, images):
    """Re-sign each {image_id, url, ...} in a list (snapshot images carry expiring URLs)."""
    for im in images or []:
        if isinstance(im, dict) and im.get("image_id"):
            url = resign(conn, im["image_id"])
            if url:
                im["url"] = url
    return images


def images_for_slide(conn, slide_id: int) -> list[dict]:
    """Attached images (with presigned URLs) for a slide. Takes an open connection."""
    rows = conn.execute(text(
        """SELECT i.id, i.storage_ref, i.alt_text, i.ai_generated
           FROM slide_images si JOIN images i ON i.id = si.image_id
           WHERE si.slide_id = :s ORDER BY si.sort_order"""), {"s": slide_id}).mappings().all()
    return [{"id": r["id"], "alt_text": r["alt_text"], "ai_generated": r["ai_generated"],
             "url": storage_service.presigned_url(r["storage_ref"])} for r in rows]


async def generate_image_bytes(prompt: str, educator_id: int) -> tuple[bytes, str]:
    """Generate ONE image on the educator's key via the OpenAI Images API. Returns
    (bytes, content_type). Network-bound — injected/overridden in tests.

    Note: a chat model (gpt-4o/gpt-4o-mini) cannot produce images — image generation needs
    a DEDICATED image model. We therefore ignore the educator's chat model here and use a
    fixed image model (env OPENAI_IMAGE_MODEL, default 'dall-e-3'; 'gpt-image-1' also works).
    Callers cap usage to one image per block to keep credit spend predictable."""
    import base64
    import os
    from fastapi import HTTPException
    from services.keys_service import get_active_key

    cred = get_active_key(educator_id)
    if not cred:
        raise HTTPException(status_code=400, detail="Nenhuma chave de IA configurada.")
    model = os.getenv("OPENAI_IMAGE_MODEL", "dall-e-3")
    size = os.getenv("OPENAI_IMAGE_SIZE", "1024x1024")
    try:
        from openai import OpenAI
        # bounded timeout so one slow/hung image never blocks the whole block-generation
        # request; the SDK retries transient errors on its own.
        client = OpenAI(api_key=cred["api_key"], timeout=float(os.getenv("OPENAI_IMAGE_TIMEOUT", "60")))
        kwargs = {"model": model, "prompt": prompt, "size": size, "n": 1}
        # dall-e-* accept response_format; gpt-image-1 always returns b64 and rejects it.
        if model.startswith("dall-e"):
            kwargs["response_format"] = "b64_json"
        res = client.images.generate(**kwargs)
        return base64.b64decode(res.data[0].b64_json), "image/png"
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Falha ao gerar imagem (verifique sua chave/modelo de imagem): {e}")
