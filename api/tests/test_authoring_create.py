"""Create-a-Trilha (#21 Geração): an educator creates a Learning Path (course + path
+ objectives + summary topics); each topic later becomes a Block via generate-blocks."""
from fastapi.testclient import TestClient
from sqlalchemy import text

from main import app
from services.auth import create_access_token
from services.db import engine

client = TestClient(app)


def _auth(t):
    return {"Authorization": f"Bearer {t}"}


def _ed(scenario):
    return create_access_token({"id": scenario["educator"], "role": "educator", "email": "e@e"})


def _drop_course(course_id):
    with engine.begin() as c:
        c.execute(text("DELETE FROM courses WHERE id=:c"), {"c": course_id})  # cascades path/topics/objectives


def test_create_path_service_persists_topics_and_objectives(scenario):
    from services.authoring_service import create_path
    res = create_path(scenario["educator"], "Minha Trilha", ["obj1", "obj2"], ["Tópico A", "Tópico B", "Tópico C"])
    try:
        assert res["topics_created"] == 3
        with engine.connect() as c:
            topics = c.execute(text("SELECT count(*) FROM summary_topics WHERE learning_path_id=:p"), {"p": res["path_id"]}).scalar()
            objs = c.execute(text("SELECT count(*) FROM objectives_specific WHERE learning_path_id=:p"), {"p": res["path_id"]}).scalar()
            owner = c.execute(text("SELECT created_by FROM courses WHERE id=:c"), {"c": res["course_id"]}).scalar()
        assert topics == 3 and objs == 2 and owner == scenario["educator"]
    finally:
        _drop_course(res["course_id"])


def test_create_path_endpoint_creates_for_caller(scenario):
    r = client.post("/api/paths", json={"title": "T", "objectives": ["o"], "topics": ["x", "y"]}, headers=_auth(_ed(scenario)))
    assert r.status_code == 200
    body = r.json()
    try:
        assert body["topics_created"] == 2
        assert body["path_id"] and body["course_id"]
    finally:
        _drop_course(body["course_id"])


def test_create_path_requires_title(scenario):
    r = client.post("/api/paths", json={"topics": ["x"]}, headers=_auth(_ed(scenario)))
    assert r.status_code == 400


def test_create_path_requires_educator(scenario):
    learner = create_access_token({"id": scenario["learner"], "role": "learner", "email": "l@l"})
    r = client.post("/api/paths", json={"title": "T", "topics": ["x"]}, headers=_auth(learner))
    assert r.status_code == 403
