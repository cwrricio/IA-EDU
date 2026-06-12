"""Authoring endpoints (#7 / ADR-0010): generate a Path's Blocks (one per topic),
and read them back. Educator-only + ownership-enforced (ADR-0013)."""
import io

from fastapi import APIRouter, Body, Depends, HTTPException, UploadFile, File
from pypdf import PdfReader

from services.auth import require_role, get_current_user
from services.db import fetch_one, fetch_all
from services.authoring_agent import AuthoringAgent, educator_agent
from services import authoring_service, storage_service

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


def _require_slide_owner(slide_id: int, user: dict):
    owner = fetch_one(
        """SELECT c.created_by FROM slides sl
           JOIN blocks bl ON bl.id = sl.block_id
           JOIN learning_paths lp ON lp.id = bl.learning_path_id
           JOIN courses c ON c.id = lp.course_id WHERE sl.id = :s""",
        s=slide_id,
    )
    if not owner:
        raise HTTPException(status_code=404, detail="Slide não encontrado")
    if owner["created_by"] != user["id"]:
        raise HTTPException(status_code=403, detail="Você não é o dono deste slide")


def get_image_generator():
    """Dependency: async (prompt, educator_id) -> (bytes, content_type) via the
    educator's key. Overridden in tests so no real DALL-E call happens."""
    from services.image_service import generate_image_bytes
    return generate_image_bytes


@router.post("/sources")
async def upload_source(file: UploadFile = File(...), agent: AuthoringAgent = Depends(educator_agent)):
    """Upload material (Source) → extract text → Agent analyzes → persist to MinIO + DB (#22)."""
    raw = await file.read()
    try:
        if (file.filename or "").lower().endswith(".pdf"):
            text_content = "".join((p.extract_text() or "") + "\n" for p in PdfReader(io.BytesIO(raw)).pages)
        else:
            text_content = raw.decode("utf-8", errors="ignore")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Não foi possível ler o arquivo: {e}")

    analysis = await agent.analyze_source(text_content)

    # Persist to MinIO + sources table
    content_type = file.content_type or "application/octet-stream"
    storage_ref = storage_service.upload_source(raw, file.filename or "source", content_type)
    source_id = authoring_service.create_source(file.filename or "source", storage_ref)

    return {"filename": file.filename, "analysis": analysis, "chars": len(text_content), "source_id": source_id}


@router.get("/paths/{path_id}")
async def get_path_detail(path_id: int, user: dict = Depends(require_role("educator"))):
    """Draft detail for the authoring wizard (title/status/objectives/topics)."""
    _require_path_owner(path_id, user)
    detail = authoring_service.get_path_detail(path_id)
    if detail is None:
        raise HTTPException(status_code=404, detail="Trilha não encontrada")
    return detail


@router.post("/paths/{path_id}/suggest-objectives")
async def suggest_objectives(path_id: int, data: dict = Body(default={}),
                             user: dict = Depends(require_role("educator")), agent: AuthoringAgent = Depends(educator_agent)):
    _require_path_owner(path_id, user)
    return await agent.propose_objectives(data.get("context", ""))


@router.put("/paths/{path_id}/objectives")
async def save_objectives(path_id: int, data: dict = Body(...), user: dict = Depends(require_role("educator"))):
    _require_path_owner(path_id, user)
    return authoring_service.save_objectives(path_id, data.get("objectives") or [])


@router.post("/paths/{path_id}/suggest-topics")
async def suggest_topics(path_id: int, data: dict = Body(default={}),
                         user: dict = Depends(require_role("educator")), agent: AuthoringAgent = Depends(educator_agent)):
    _require_path_owner(path_id, user)
    return await agent.derive_summary(data.get("context", ""), data.get("objectives", ""))


@router.put("/paths/{path_id}/topics")
async def save_topics(path_id: int, data: dict = Body(...), user: dict = Depends(require_role("educator"))):
    _require_path_owner(path_id, user)
    return authoring_service.save_topics(path_id, data.get("topics") or [])


@router.put("/paths/{path_id}/prerequisite")
async def set_prerequisite(path_id: int, data: dict = Body(...), user: dict = Depends(require_role("educator"))):
    """Toggle sequential block unlocking for this Path (#4). Owner-only."""
    _require_path_owner(path_id, user)
    return authoring_service.set_requires_prerequisite(path_id, bool(data.get("enabled")))


@router.put("/paths/{path_id}/blank-policy")
async def set_blank_policy(path_id: int, data: dict = Body(...), user: dict = Depends(require_role("educator"))):
    """Toggle whether learners may leave quiz questions blank (#20). Owner-only."""
    _require_path_owner(path_id, user)
    return authoring_service.set_allow_blank_answers(path_id, bool(data.get("enabled")))


@router.post("/paths/{path_id}/publish")
async def publish_path(path_id: int, user: dict = Depends(require_role("educator"))):
    _require_path_owner(path_id, user)
    from services import class_service
    result = authoring_service.publish_path(path_id)
    share = class_service.ensure_class_with_code(path_id, user["id"])  # Kahoot-like code
    return {**result, "access_code": share["access_code"], "class_id": share["class_id"]}


@router.get("/paths/{path_id}/share")
async def path_share(path_id: int, user: dict = Depends(require_role("educator"))):
    """Access code + title for sharing a Trail (educator/owner)."""
    _require_path_owner(path_id, user)
    from services import class_service
    info = class_service.get_share_info(path_id)
    if info is None:
        raise HTTPException(status_code=404, detail="Trilha não encontrada")
    if not info["access_code"]:  # ensure one exists on demand
        ensured = class_service.ensure_class_with_code(path_id, user["id"])
        info["access_code"] = ensured["access_code"]
    return info


@router.put("/paths/{path_id}/status")
async def set_path_status(path_id: int, data: dict = Body(...), user: dict = Depends(require_role("educator"))):
    """Archive ('archived') or restore ('published') a Path (#10). Owner-only."""
    _require_path_owner(path_id, user)
    return authoring_service.set_path_status(path_id, (data.get("status") or "").strip())


@router.delete("/paths/{path_id}")
async def discard_path(path_id: int, user: dict = Depends(require_role("educator"))):
    """Delete a Path (draft or published) and its course (cascades). Owner-only (#10)."""
    _require_path_owner(path_id, user)
    return authoring_service.discard_path(path_id)


@router.post("/paths")
async def create_path(data: dict = Body(default={}), user: dict = Depends(require_role("educator"))):
    """Create a new Trilha (course + path + objectives + topics) owned by the educator."""
    title = (data.get("title") or "").strip()
    if not title:
        raise HTTPException(status_code=400, detail="Título é obrigatório")
    return authoring_service.create_path(
        user["id"], title, data.get("objectives") or [], data.get("topics") or [],
        source_id=data.get("source_id"))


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


@router.post("/blocks/{block_id}/slide")
async def add_block_slide(block_id: int, data: dict = Body(default={}), user: dict = Depends(require_role("educator"))):
    """Add a blank slide to a Block in the canvas (#15). Owner-only."""
    _require_block_owner(block_id, user)
    return authoring_service.add_slide(block_id, (data.get("stage_type") or "conteudo"), (data.get("title") or "Novo slide"))


@router.delete("/slides/{slide_id}")
async def delete_block_slide(slide_id: int, user: dict = Depends(require_role("educator"))):
    """Delete a slide from the canvas (#15). Owner-only."""
    _require_slide_owner(slide_id, user)
    return authoring_service.delete_slide(slide_id)


@router.post("/slides/{slide_id}/image")
async def generate_slide_image(slide_id: int, data: dict = Body(...),
                               user: dict = Depends(require_role("educator")),
                               generate=Depends(get_image_generator)):
    """Generate an image on the educator's key (#9/ADR-0011) and attach it to the slide."""
    _require_slide_owner(slide_id, user)
    from services import image_service
    prompt = (data.get("prompt") or "").strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Descreva a imagem (prompt).")
    raw, content_type = await generate(prompt, user["id"])
    return image_service.attach_image(slide_id, raw, data.get("alt_text") or prompt,
                                      educator_id=user["id"], content_type=content_type)


@router.post("/slides/{slide_id}/image/upload")
async def upload_slide_image(slide_id: int, file: UploadFile = File(...),
                             user: dict = Depends(require_role("educator"))):
    """Upload an image -> MinIO, LINKED to the slide (so it shows in editor + learner view
    via slide_images, same as AI images — the structured editor has no freeform layout)."""
    _require_slide_owner(slide_id, user)
    from services import image_service
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Arquivo vazio.")
    return image_service.attach_image(slide_id, raw, file.filename or "upload",
                                      educator_id=user["id"],
                                      content_type=file.content_type or "image/png",
                                      ai_generated=False)


@router.delete("/slides/{slide_id}/images/{image_id}")
async def detach_slide_image(slide_id: int, image_id: int,
                             user: dict = Depends(require_role("educator"))):
    """Remove an image from a slide (unlink). Owner-only."""
    _require_slide_owner(slide_id, user)
    from services import image_service
    return image_service.detach_image(slide_id, image_id)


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
