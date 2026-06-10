import time
from fastapi import APIRouter, HTTPException, Body, Depends
from services.auth import get_current_user
from services.db_service import DatabaseService

router = APIRouter(prefix="/api", tags=["progress"])


@router.post("/save-progress")
async def save_progress(data: dict = Body(...), user: dict = Depends(get_current_user)):
    try:
        user_id = str(user["id"])
        course_id = data.get("course_id")
        step = data.get("step")
        content = data.get("content")
        title = data.get("title")
        description = data.get("description")
        if not course_id:
            course_id = f"course_{int(time.time())}"
        DatabaseService.save_progress(user_id, course_id, step, content, title, description)
        return {"success": True, "message": f"Progress saved for step {step}", "course_id": course_id}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error saving progress: {str(e)}")


@router.post("/user-progress")
async def save_user_progress(data: dict = Body(...), user: dict = Depends(get_current_user)):
    try:
        user_id = str(user["id"])
        course_id = data.get("course_id")
        content_id = data.get("content_id")
        if not course_id or not content_id:
            raise HTTPException(status_code=400, detail="course_id e content_id são obrigatórios")
        progress_data = {"lastAccess": int(time.time())}
        if "completed" in data:
            progress_data["completed"] = data["completed"]
        if "score" in data:
            progress_data["score"] = data["score"]
        DatabaseService.save_user_progress(user_id, course_id, content_id, progress_data)
        return {"success": True, "message": "Progresso salvo com sucesso"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao salvar progresso: {str(e)}")


@router.get("/user-progress-by-course/{user_id}/{course_id}")
async def get_user_progress_by_course(user_id: str, course_id: str, _user: dict = Depends(get_current_user)):
    try:
        return DatabaseService.get_user_progress_by_course(user_id, course_id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao buscar progresso: {str(e)}")


@router.get("/user-progress/{user_id}")
async def get_user_progress(user_id: str, _user: dict = Depends(get_current_user)):
    try:
        return DatabaseService.get_user_progress(user_id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao buscar progresso: {str(e)}")


@router.post("/update-course-access")
async def update_course_access(data: dict = Body(...), user: dict = Depends(get_current_user)):
    try:
        user_id = str(user["id"])
        course_id = data.get("course_id")
        timestamp = data.get("timestamp") or int(time.time())
        if not course_id:
            raise HTTPException(status_code=400, detail="course_id é obrigatório")
        DatabaseService.update_course_last_accessed(user_id, course_id, timestamp)
        return {"success": True, "message": "Timestamp de acesso atualizado com sucesso"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao atualizar timestamp: {str(e)}")
