"""Authoring endpoints (#7 / ADR-0010): generate a Path's Blocks (one per topic),
and read them back. Educator-only + ownership-enforced (ADR-0013)."""
from fastapi import APIRouter, Body, Depends, HTTPException

from services.auth import require_role, get_current_user
from services.db import fetch_one, fetch_all
from services.llm_service import LLMService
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


@router.post("/paths/{path_id}/generate-blocks")
async def generate_blocks(path_id: int, data: dict = Body(default={}), user: dict = Depends(require_role("educator"))):
    _require_path_owner(path_id, user)
    llm = LLMService.for_educator(user["id"])
    return await authoring_service.generate_path_blocks(path_id, llm, data.get("context", ""), data.get("limit"))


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
