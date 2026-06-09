"""Educator BYO API key + image-policy endpoints (ADR-0011). Educator-only;
the secret is never returned to the client (only masked metadata)."""
from fastapi import APIRouter, Body, Depends, HTTPException

from services.auth import require_role
from services import keys_service

router = APIRouter(prefix="/api", tags=["keys"])


@router.get("/keys")
async def get_keys(user: dict = Depends(require_role("educator"))):
    return keys_service.get_key_meta(user["id"])


@router.post("/keys")
async def save_key(data: dict = Body(...), user: dict = Depends(require_role("educator"))):
    provider = data.get("provider", "openai")
    model = data.get("model", "gpt-4o")
    api_key = data.get("api_key")
    if not api_key:
        raise HTTPException(status_code=400, detail="api_key é obrigatório")
    keys_service.set_key(user["id"], provider, model, api_key)
    return {"success": True, **keys_service.get_key_meta(user["id"])}


@router.post("/keys/validate")
async def validate_key(data: dict = Body(...), user: dict = Depends(require_role("educator"))):
    """Best-effort validation by listing models with the supplied key."""
    api_key = data.get("api_key") or (keys_service.get_active_key(user["id"]) or {}).get("api_key")
    if not api_key:
        raise HTTPException(status_code=400, detail="Nenhuma chave para validar")
    try:
        from openai import OpenAI

        OpenAI(api_key=api_key).models.list()
        return {"valid": True}
    except Exception as e:
        return {"valid": False, "error": str(e)}


@router.get("/image-prefs")
async def get_image_prefs(user: dict = Depends(require_role("educator"))):
    return {"generate_images": keys_service.get_image_prefs(user["id"])}


@router.post("/image-prefs")
async def set_image_prefs(data: dict = Body(...), user: dict = Depends(require_role("educator"))):
    keys_service.set_image_prefs(user["id"], bool(data.get("generate_images", False)))
    return {"success": True, "generate_images": keys_service.get_image_prefs(user["id"])}
