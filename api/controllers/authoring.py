"""Authoring endpoints (#7 / ADR-0010): generate a Path's Blocks (one per topic),
and read them back. Educator-only + ownership-enforced (ADR-0013)."""
from fastapi import APIRouter, Body, Depends, HTTPException

from services.auth import require_role, get_current_user
from services.db import fetch_one, fetch_all
from services.authoring_agent import AuthoringAgent
from services import authoring_service

router = APIRouter(prefix="/api", tags=["authoring"])


def _require_path_owner(path_id: int, user: dict):
    owner = fetch_one(
        "SELECT c.created_by FROM learning_paths lp JOIN courses c ON c.id = lp.course_id WHERE lp.id = :p",
        p=path_id,
    )
    if not owner:
        raise HTTPException(status_code=404, detail="Trilha não encontrada")
    if owner["created_by"] != user["id"]:
        raise HTTPException(status_code=403, detail="Você não é o dono desta trilha")


def _require_block_owner(block_id: int, user: dict):
    owner = fetch_one(
        """SELECT c.created_by FROM blocks bl
           JOIN learning_paths lp ON lp.id = bl.learning_path_id
           JOIN courses c ON c.id = lp.course_id WHERE bl.id = :b""",
        b=block_id,
    )
    if not owner:
        raise HTTPException(status_code=404, detail="Bloco não encontrado")
    if owner["created_by"] != user["id"]:
        raise HTTPException(status_code=403, detail="Você não é o dono deste bloco")


@router.post("/paths")
async def create_path(data: dict = Body(default={}), user: dict = Depends(require_role("educator"))):
    """Create a new Trilha (course + path + objectives + topics) owned by the educator."""
    title = (data.get("title") or "").strip()
    if not title:
        raise HTTPException(status_code=400, detail="Título é obrigatório")
    return authoring_service.create_path(
        user["id"], title, data.get("objectives") or [], data.get("topics") or [])


@router.post("/paths/{path_id}/generate-blocks")
async def generate_blocks(path_id: int, data: dict = Body(default={}), user: dict = Depends(require_role("educator"))):
    from openai import AuthenticationError, OpenAIError

    _require_path_owner(path_id, user)
    agent = AuthoringAgent.for_educator(user["id"])
    try:
        return await authoring_service.generate_path_blocks(path_id, agent, data.get("context", ""), data.get("limit"))
    except AuthenticationError:
        raise HTTPException(status_code=400, detail="Chave de IA inválida ou ausente. Atualize sua chave no Perfil.")
    except OpenAIError as e:
        raise HTTPException(status_code=502, detail=f"Falha no provedor de IA: {e}")


@router.get("/blocks/{block_id}")
async def get_block(block_id: int, user: dict = Depends(require_role("educator"))):
    """A Block's editable slides (Base Version) for the owning educator."""
    _require_block_owner(block_id, user)
    view = authoring_service.get_block_slides(block_id)
    if view is None:
        raise HTTPException(status_code=404, detail="Bloco não encontrado")
    return view


@router.put("/blocks/{block_id}/slides")
async def save_block(block_id: int, data: dict = Body(...), user: dict = Depends(require_role("educator"))):
    """Save edited slide title/body (the Canva-like Base Version editor)."""
    _require_block_owner(block_id, user)
    return authoring_service.save_block_slides(block_id, data.get("slides") or [])


@router.get("/paths/{path_id}/blocks")
async def get_blocks(path_id: int, user: dict = Depends(get_current_user)):
    blocks = fetch_all(
        "SELECT id, sort_order, title FROM blocks WHERE learning_path_id = :p ORDER BY sort_order",
        p=path_id,
    )
    for b in blocks:
        b["slides"] = fetch_all(
            "SELECT sort_order, stage_type, title FROM slides WHERE block_id = :b ORDER BY sort_order",
            b=b["id"],
        )
    return {"path_id": path_id, "blocks": blocks}
