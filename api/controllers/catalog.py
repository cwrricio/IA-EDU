"""Catalog endpoints (#19): the caller's own Paths (educator) / enrolled Paths
(learner). Identity from the JWT (ADR-0013)."""
from fastapi import APIRouter, Body, Depends

from services.auth import require_role
from services import catalog_service, monitor_service, class_service

router = APIRouter(prefix="/api", tags=["catalog"])


@router.get("/my/paths")
async def my_paths(user: dict = Depends(require_role("educator"))):
    return {"paths": catalog_service.educator_paths(user["id"], is_admin=user["role"] == "admin")}


@router.get("/my/enrollments")
async def my_enrollments(archived: bool = False, user: dict = Depends(require_role("learner"))):
    return {"enrollments": catalog_service.learner_paths(user["id"], archived=archived)}


@router.put("/enrollments/{enrollment_id}/archive")
async def archive_enrollment(enrollment_id: int, data: dict = Body(...),
                             user: dict = Depends(require_role("learner"))):
    """Learner archives/unarchives one of their own trails (#6)."""
    from fastapi import HTTPException
    ok = catalog_service.set_enrollment_archived(enrollment_id, user["id"], bool(data.get("archived", True)))
    if not ok:
        raise HTTPException(status_code=404, detail="Matrícula não encontrada")
    return {"ok": True, "archived": bool(data.get("archived", True))}


@router.get("/my/class-stats")
async def my_class_stats(user: dict = Depends(require_role("educator"))):
    return monitor_service.class_stats(user["id"], is_admin=user["role"] == "admin")


@router.get("/my/paths/{path_id}/detail")
async def my_path_detail(path_id: int, user: dict = Depends(require_role("educator"))):
    """Drill-down for one of the educator's Paths: per-learner, per-block, per-attempt,
    question-by-question (correct/incorrect/blank) (#15/#21). Owner-only."""
    from fastapi import HTTPException
    if user["role"] != "admin" and monitor_service.path_owner(path_id) != user["id"]:
        raise HTTPException(status_code=403, detail="Você não é o dono desta trilha")
    return monitor_service.path_attempt_detail(path_id)


@router.post("/join")
async def join_by_code(data: dict = Body(...), user: dict = Depends(require_role("learner"))):
    """Learner enrolls in a Trail by typing its access code (Kahoot-like)."""
    from fastapi import HTTPException
    result = class_service.join_by_code(user["id"], data.get("code", ""))
    if result.get("error"):
        raise HTTPException(status_code=404, detail=result["error"])
    from services import notification_service
    notification_service.notify(
        user["id"], "enrolled", "Você entrou em uma trilha",
        f"Bem-vindo à trilha \"{result['title']}\". Bons estudos!",
        link=f"/trilha/{result['enrollment_id']}/{result['path_id']}")
    return result
