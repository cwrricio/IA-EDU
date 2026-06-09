"""Runtime endpoints (#10/#11 / ADR-0004/0007/0010): drive a Learner through a Block.
Identity comes from the JWT and the enrollment must belong to the caller (ADR-0013) —
the service layer (services/runtime_service.py) holds the scoring/banding/regeneration."""
from fastapi import APIRouter, Body, Depends, HTTPException

from services.auth import require_role
from services.db import fetch_one
from services import runtime_service

router = APIRouter(prefix="/api", tags=["runtime"])


def _require_enrollment_owner(enrollment_id: int, user: dict):
    """The caller must be the learner enrolled here — never trust a body user_id."""
    row = fetch_one("SELECT learner_id FROM enrollments WHERE id = :e", e=enrollment_id)
    if not row:
        raise HTTPException(status_code=404, detail="Matrícula não encontrada")
    if row["learner_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Esta matrícula não é sua")


@router.post("/enrollments/{enrollment_id}/blocks/{block_id}/diagnostic")
async def submit_diagnostic(enrollment_id: int, block_id: int,
                            data: dict = Body(...), user: dict = Depends(require_role("learner"))):
    _require_enrollment_owner(enrollment_id, user)
    return runtime_service.submit_diagnostic(enrollment_id, block_id, data["selected"])


@router.post("/enrollments/{enrollment_id}/blocks/{block_id}/evaluative")
async def submit_evaluative(enrollment_id: int, block_id: int,
                            data: dict = Body(...), user: dict = Depends(require_role("learner"))):
    _require_enrollment_owner(enrollment_id, user)
    return runtime_service.submit_evaluative(enrollment_id, block_id, data["selected"])
