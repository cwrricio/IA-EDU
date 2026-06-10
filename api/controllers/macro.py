"""Macro Agent endpoints (#13/#14/#15): educator briefings and clustering runs."""
from fastapi import APIRouter, BackgroundTasks, Body, Depends, HTTPException

from services.auth import require_role
from services import macro_service
from services.macro_agent import MacroAgent, macro_agent

router = APIRouter(prefix="/api", tags=["macro"])


@router.get("/my/briefings")
async def list_briefings(user: dict = Depends(require_role("educator"))):
    """Active (unresolved) learner-alert briefings for the educator's classes."""
    return {"briefings": macro_service.get_briefings_for_educator(user["id"])}


@router.patch("/briefings/{alert_id}/resolve")
async def resolve_briefing(alert_id: int, user: dict = Depends(require_role("educator"))):
    """Mark a briefing as resolved (seen by the educator)."""
    if not macro_service.resolve_briefing(alert_id, user["id"]):
        raise HTTPException(status_code=404, detail="Alerta não encontrado")
    return {"resolved": True}


@router.post("/my/cluster-approaches")
async def cluster_approaches(
    background_tasks: BackgroundTasks,
    data: dict = Body(default={}),
    user: dict = Depends(require_role("educator")),
    agent: MacroAgent = Depends(macro_agent),
):
    """Trigger a Clustering Run on all approach descriptions from the educator's classes.
    The clustering (LLM) runs in the background; returns the run_id once saved."""
    from services.db import engine
    from sqlalchemy import text

    with engine.connect() as c:
        approaches = [r[0] for r in c.execute(text("""
            SELECT DISTINCT at.approach_description
            FROM attempts at
            JOIN enrollments e ON e.id = at.enrollment_id
            JOIN classes cl ON cl.id = e.class_id
            WHERE cl.created_by = :eid AND at.approach_description IS NOT NULL
        """), {"eid": user["id"]}).all()]

    if not approaches:
        return {"run_id": None, "message": "Nenhuma abordagem encontrada para agrupar."}

    async def _run():
        clusters_raw = await agent.cluster_approaches(approaches)
        clusters = [{"label": c["label"], "approach_ids": []} for c in clusters_raw]
        macro_service.save_clustering_run(clusters, notes=f"educator_{user['id']}")

    background_tasks.add_task(_run)
    return {"status": "clustering iniciado", "approaches_found": len(approaches)}
