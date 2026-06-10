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


def images_for_slide(conn, slide_id: int) -> list[dict]:
    """Attached images (with presigned URLs) for a slide. Takes an open connection."""
    rows = conn.execute(text(
        """SELECT i.id, i.storage_ref, i.alt_text, i.ai_generated
           FROM slide_images si JOIN images i ON i.id = si.image_id
           WHERE si.slide_id = :s ORDER BY si.sort_order"""), {"s": slide_id}).mappings().all()
    return [{"id": r["id"], "alt_text": r["alt_text"], "ai_generated": r["ai_generated"],
             "url": storage_service.presigned_url(r["storage_ref"])} for r in rows]


async def generate_image_bytes(prompt: str, educator_id: int) -> tuple[bytes, str]:
    """Generate an image via OpenAI (DALL-E 3) on the educator's key. Returns (bytes, content_type).
    Network-bound — injected/overridden in tests."""
    import base64
    from fastapi import HTTPException
    from services.keys_service import get_active_key

    cred = get_active_key(educator_id)
    if not cred:
        raise HTTPException(status_code=400, detail="Nenhuma chave de IA configurada.")
    try:
        from openai import OpenAI
        client = OpenAI(api_key=cred["api_key"])
        res = client.images.generate(model="dall-e-3", prompt=prompt, size="1024x1024",
                                     response_format="b64_json", n=1)
        return base64.b64decode(res.data[0].b64_json), "image/png"
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Falha ao gerar imagem (verifique sua chave): {e}")
