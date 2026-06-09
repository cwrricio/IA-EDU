from fastapi import APIRouter, Depends
from services.authoring_agent import AuthoringAgent, educator_agent

router = APIRouter(prefix="/api", tags=["syllabus"])


@router.post("/generate-syllabus")
async def generate_syllabus(
    data: dict, agent: AuthoringAgent = Depends(educator_agent)
):
    # The Authoring Agent derives the Summary topics (Curation Gate — educator edits)
    try:
        context = data.get("context", "AI in education")
        return await agent.derive_summary(context)
    except Exception as e:
        print(f"Error in generate_syllabus: {type(e).__name__}: {str(e)}")
        # Fallback to example data if there's an error
        return {
            "topics": [
                {"id": 1, "title": "Introduction to Software Metrics", "depth": 3},
                {"id": 2, "title": "Process Metrics", "depth": 4},
                {"id": 3, "title": "Project Metrics", "depth": 3},
                {"id": 4, "title": "Product Metrics", "depth": 4},
                {"id": 5, "title": "Implementation of Metrics Programs", "depth": 3}
            ]
        }
