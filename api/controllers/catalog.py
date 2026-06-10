"""Catalog endpoints (#19): the caller's own Paths (educator) / enrolled Paths
(learner). Identity from the JWT (ADR-0013)."""
from fastapi import APIRouter, Depends

from services.auth import require_role
from services import catalog_service, monitor_service

router = APIRouter(prefix="/api", tags=["catalog"])


@router.get("/my/paths")
async def my_paths(user: dict = Depends(require_role("educator"))):
    return {"paths": catalog_service.educator_paths(user["id"])}


@router.get("/my/enrollments")
async def my_enrollments(user: dict = Depends(require_role("learner"))):
    return {"enrollments": catalog_service.learner_paths(user["id"])}


@router.get("/my/class-stats")
async def my_class_stats(user: dict = Depends(require_role("educator"))):
    return monitor_service.class_stats(user["id"])
