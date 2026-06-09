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


def _resolve_block_educator(block_id: int) -> int:
    """The Educator who owns this Block's Path — whose key pays for regeneration (ADR-0011)."""
    row = fetch_one(
        """SELECT c.created_by FROM blocks bl
           JOIN learning_paths lp ON lp.id = bl.learning_path_id
           JOIN courses c ON c.id = lp.course_id
           WHERE bl.id = :b""",
        b=block_id,
    )
    if not row:
        raise HTTPException(status_code=404, detail="Bloco não encontrado")
    return row["created_by"]


def get_regenerator():
    """Dependency: an async `regen(enrollment_id, block_id, educator_id)` that produces
    {"approach", "block"} via the Authoring Agent on the Educator's key (ADR-0008/0011).
    Overridden in tests to avoid real LLM calls."""
    from services.authoring_agent import AuthoringAgent

    async def _regen(enrollment_id: int, block_id: int, educator_id: int):
        tried = runtime_service.tried_approaches(enrollment_id, block_id)
        block = fetch_one("SELECT title FROM blocks WHERE id = :b", b=block_id)
        agent = AuthoringAgent.for_educator(educator_id)
        return await agent.regenerate_block(block["title"], "", tried)

    return _regen


@router.get("/enrollments/{enrollment_id}/blocks/{block_id}")
async def get_block(enrollment_id: int, block_id: int, user: dict = Depends(require_role("learner"))):
    """The playable Block for the enrolled Learner: stages + run state, no answer keys."""
    _require_enrollment_owner(enrollment_id, user)
    view = runtime_service.get_block_for_learner(enrollment_id, block_id)
    if view is None:
        raise HTTPException(status_code=404, detail="Bloco não encontrado")
    return view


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


@router.post("/enrollments/{enrollment_id}/blocks/{block_id}/regenerate")
async def regenerate(enrollment_id: int, block_id: int,
                     user: dict = Depends(require_role("learner")), regen=Depends(get_regenerator)):
    """Re-work a failing Block on the Educator's key (ADR-0007/0011) and reopen the run
    for another Evaluative. The Learner triggers it but pays nothing."""
    _require_enrollment_owner(enrollment_id, user)
    educator_id = _resolve_block_educator(block_id)
    produced = await regen(enrollment_id, block_id, educator_id)
    return runtime_service.regenerate(
        enrollment_id, block_id, lambda _tried: produced, paid_by_user_id=educator_id)
