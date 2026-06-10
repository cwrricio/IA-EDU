"""Runtime endpoints (#10/#11 / ADR-0004/0007/0010): drive a Learner through a Block.
Identity comes from the JWT and the enrollment must belong to the caller (ADR-0013) —
the service layer (services/runtime_service.py) holds the scoring/banding/regeneration."""
from fastapi import APIRouter, BackgroundTasks, Body, Depends, HTTPException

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
        from services import macro_service, image_service

        tried = runtime_service.tried_approaches(enrollment_id, block_id)
        block = fetch_one("SELECT title FROM blocks WHERE id = :b", b=block_id)
        # Affinity (#13): prefer approaches that have worked for THIS learner before.
        learner = fetch_one("SELECT learner_id FROM enrollments WHERE id = :e", e=enrollment_id)
        affinity = macro_service.get_affinity(learner["learner_id"]) if learner else None
        preferred = (affinity or {}).get("preferred", [])
        # Sanfona seed (#6): expand the content the learner just failed on, never rebuild blank.
        prior = runtime_service.prior_artifact(enrollment_id, block_id)
        agent = AuthoringAgent.for_educator(educator_id)
        produced = await agent.regenerate_block(block["title"], "", tried, preferred=preferred, prior=prior)
        # Image policy (#12): ON -> generate on the educator key; OFF -> reuse base refs.
        produced["block"] = await image_service.apply_regen_image_policy(
            produced.get("block") or {}, block_id, educator_id)
        if not (produced.get("block") or {}).get("conteudo"):
            raise HTTPException(status_code=502,
                detail="A IA não retornou conteúdo válido para a nova versão. Tente novamente.")
        return produced

    return _regen


@router.get("/enrollments/{enrollment_id}/blocks")
async def list_blocks(enrollment_id: int, user: dict = Depends(require_role("learner"))):
    """The Path's Blocks for the enrolled Learner, with per-block status + sequential lock (#4)."""
    _require_enrollment_owner(enrollment_id, user)
    data = runtime_service.list_blocks_for_learner(enrollment_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Matrícula não encontrada")
    return data


@router.get("/enrollments/{enrollment_id}/blocks/{block_id}")
async def get_block(enrollment_id: int, block_id: int, user: dict = Depends(require_role("learner"))):
    """The playable Block for the enrolled Learner: stages + run state, no answer keys."""
    _require_enrollment_owner(enrollment_id, user)
    if runtime_service.block_locked(enrollment_id, block_id):
        raise HTTPException(status_code=403, detail="Conclua o bloco anterior para liberar este.")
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
    result = runtime_service.submit_evaluative(enrollment_id, block_id, data["selected"])
    # Update approach affinity deterministically (no LLM — just tally)
    from services import macro_service
    last_approach = fetch_one(
        "SELECT approach_description FROM attempts WHERE enrollment_id=:e AND block_id=:b "
        "AND approach_description IS NOT NULL ORDER BY cycle_number DESC LIMIT 1",
        e=enrollment_id, b=block_id,
    )
    if last_approach and last_approach["approach_description"]:
        macro_service.update_affinity(user["id"], last_approach["approach_description"], result["passed"])
    return result


def get_macro_briefer():
    """Dependency: async function that generates a briefing via the MacroAgent.
    Overridden in tests to avoid real LLM calls."""
    from services.macro_agent import MacroAgent
    from services import macro_service
    from services.db import fetch_one

    async def _brief(enrollment_id: int, block_id: int, learner_id: int, educator_id: int, cycle: int):
        if cycle < 2:  # only brief when learner has failed at least twice
            return
        try:
            agent = MacroAgent.for_educator(educator_id)
            block = fetch_one("SELECT title FROM blocks WHERE id=:b", b=block_id)
            learner = fetch_one("SELECT email FROM users WHERE id=:u", u=learner_id)
            class_row = fetch_one(
                """SELECT cl.id FROM classes cl
                   JOIN enrollments e ON e.class_id = cl.id WHERE e.id=:eid LIMIT 1""",
                eid=enrollment_id,
            )
            from services.db import engine
            from sqlalchemy import text
            with engine.connect() as c:
                attempts = [dict(r) for r in c.execute(text(
                    "SELECT approach_description, evaluative_score, passed FROM attempts "
                    "WHERE enrollment_id=:e AND block_id=:b ORDER BY cycle_number"
                ), {"e": enrollment_id, "b": block_id}).mappings().all()]
            affinity = macro_service.get_affinity(learner_id)
            briefing = await agent.generate_briefing(
                learner["email"], block["title"], attempts, affinity
            )
            if class_row:
                macro_service.save_briefing(class_row["id"], learner_id, block_id, briefing)
                from services import notification_service
                notification_service.notify(
                    educator_id, "attention", "Um aluno precisa de atenção",
                    f"{learner['email']} está com dificuldade em '{block['title']}'.",
                    link="/monitorar")
        except Exception:
            pass  # briefing is best-effort; never fail the learner's request

    return _brief


@router.post("/enrollments/{enrollment_id}/blocks/{block_id}/regenerate")
async def regenerate(enrollment_id: int, block_id: int,
                     background_tasks: BackgroundTasks,
                     user: dict = Depends(require_role("learner")),
                     regen=Depends(get_regenerator),
                     briefer=Depends(get_macro_briefer)):
    """Re-work a failing Block on the Educator's key (ADR-0007/0011) and reopen the run
    for another Evaluative. Briefing generation fires in the background (best-effort)."""
    _require_enrollment_owner(enrollment_id, user)
    educator_id = _resolve_block_educator(block_id)
    produced = await regen(enrollment_id, block_id, educator_id)
    result = runtime_service.regenerate(
        enrollment_id, block_id, lambda _tried: produced, paid_by_user_id=educator_id)
    background_tasks.add_task(
        briefer, enrollment_id, block_id, user["id"], educator_id, result["cycle"]
    )
    from services import notification_service
    notification_service.notify(
        user["id"], "regen", "Nova versão da explicação pronta",
        f"Reformulamos o conteúdo com a abordagem: {result.get('approach', 'nova')}. Tente de novo!",
        link=f"/bloco/{enrollment_id}/{block_id}")
    return result
