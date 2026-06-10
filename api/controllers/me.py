"""Self-service profile, avatar, notifications, and learner performance. Identity is the
JWT principal (ADR-0013) — a user only reads/edits their own data."""
from fastapi import APIRouter, Body, Depends, File, HTTPException, UploadFile

from services.auth import get_current_user, require_role
from services import profile_service, notification_service, monitor_service

router = APIRouter(prefix="/api", tags=["me"])


@router.get("/me/profile")
async def my_profile(user: dict = Depends(get_current_user)):
    p = profile_service.get_profile(user["id"])
    if not p:
        raise HTTPException(status_code=404, detail="Perfil não encontrado")
    return p


@router.patch("/me/profile")
async def update_my_profile(data: dict = Body(...), user: dict = Depends(get_current_user)):
    return profile_service.update_profile(user["id"], username=data.get("username"), bio=data.get("bio"))


@router.post("/me/avatar")
async def upload_avatar(file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Arquivo vazio.")
    return profile_service.set_avatar(user["id"], raw, file.content_type or "image/png")


@router.get("/me/notifications")
async def my_notifications(user: dict = Depends(get_current_user)):
    return notification_service.list_for_user(user["id"])


@router.post("/me/notifications/read")
async def mark_notifications_read(data: dict = Body(default={}), user: dict = Depends(get_current_user)):
    n = notification_service.mark_read(user["id"], data.get("id"))
    return {"marked": n}


@router.get("/me/performance")
async def my_performance(user: dict = Depends(require_role("learner"))):
    return monitor_service.learner_performance(user["id"])
