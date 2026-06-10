import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

# Import routers
from controllers.document import router as document_router
from controllers.objectives import router as objectives_router
from controllers.syllabus import router as syllabus_router
from controllers.content import router as content_router
from controllers.progress import router as progress_router
from controllers.course import router as courses_router
from controllers.auth import router as auth_router
from controllers.user import router as user_router
from controllers.course_metadata import router as course_metadata_router
from controllers.keys import router as keys_router
from controllers.authoring import router as authoring_router
from controllers.runtime import router as runtime_router
from controllers.catalog import router as catalog_router
from controllers.macro import router as macro_router
from controllers.me import router as me_router

app = FastAPI(title="IA-EDU API")

# Enable CORS for your React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # Your React dev server
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health():
    """Liveness + DB connectivity (ADR-0012). DB check is lazy so the app still
    imports without psycopg installed locally."""
    db_ok = None
    db_url = os.getenv("DATABASE_URL")
    if db_url:
        try:
            import psycopg  # imported lazily

            # SQLAlchemy-style URL → libpq DSN
            dsn = db_url.replace("postgresql+psycopg://", "postgresql://")
            with psycopg.connect(dsn, connect_timeout=3) as conn:
                conn.execute("SELECT 1")
            db_ok = True
        except Exception:
            db_ok = False
    return {"status": "ok", "db": db_ok}


# Include routers
app.include_router(document_router)
app.include_router(objectives_router)
app.include_router(syllabus_router)
app.include_router(content_router)
app.include_router(progress_router)
app.include_router(courses_router)
app.include_router(auth_router)
app.include_router(user_router)
app.include_router(course_metadata_router)
app.include_router(keys_router)
app.include_router(authoring_router)
app.include_router(runtime_router)
app.include_router(catalog_router)
app.include_router(macro_router)
app.include_router(me_router)

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
