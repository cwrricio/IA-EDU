"""HITL authoring (#7/#21/#22): Curation Gate pipeline — the Authoring Agent suggests
objectives/topics, the educator edits & saves each stage, then publishes (draft->published).
Agent calls are injected (offline)."""
from fastapi.testclient import TestClient
from sqlalchemy import text

from main import app
from services.auth import create_access_token
from services.authoring_agent import educator_agent
from services.db import engine

client = TestClient(app)


def _auth(t):
    return {"Authorization": f"Bearer {t}"}


def _ed(scenario):
    return create_access_token({"id": scenario["educator"], "role": "educator", "email": "e@e"})


class _FakeAgent:
    async def analyze_source(self, text):
        return "análise do material"

    async def propose_objectives(self, context):
        return {"general": "obj geral", "specific": [{"id": "1", "text": "esp 1"}]}

    async def derive_summary(self, context, objectives=""):
        return {"topics": [{"id": 1, "title": "Tópico 1", "depth": 3}, {"id": 2, "title": "Tópico 2", "depth": 3}]}


def _fake_agent_override():
    app.dependency_overrides[educator_agent] = lambda: _FakeAgent()


def _clear_override():
    app.dependency_overrides.pop(educator_agent, None)


# --- deterministic (save / publish / detail) ---

def test_save_objectives_then_detail(scenario):
    r = client.put(f"/api/paths/{scenario['path']}/objectives",
                   json={"objectives": ["Compreender X", "Aplicar Y"]}, headers=_auth(_ed(scenario)))
    assert r.status_code == 200
    detail = client.get(f"/api/paths/{scenario['path']}", headers=_auth(_ed(scenario))).json()
    assert detail["objectives"] == ["Compreender X", "Aplicar Y"]


def test_save_topics_then_detail(scenario):
    r = client.put(f"/api/paths/{scenario['path']}/topics",
                   json={"topics": ["T1", "T2", "T3"]}, headers=_auth(_ed(scenario)))
    assert r.status_code == 200
    detail = client.get(f"/api/paths/{scenario['path']}", headers=_auth(_ed(scenario))).json()
    assert [t["title"] for t in detail["topics"]] == ["T1", "T2", "T3"]


def test_publish_sets_status(scenario):
    r = client.post(f"/api/paths/{scenario['path']}/publish", headers=_auth(_ed(scenario)))
    assert r.status_code == 200
    detail = client.get(f"/api/paths/{scenario['path']}", headers=_auth(_ed(scenario))).json()
    assert detail["status"] == "published"


def test_detail_requires_owner(scenario):
    intruder = create_access_token({"id": 999999, "role": "educator", "email": "x@x"})
    assert client.get(f"/api/paths/{scenario['path']}", headers=_auth(intruder)).status_code == 403


def test_discard_draft_deletes_path(scenario):
    # create a throwaway draft owned by the educator
    res = client.post("/api/paths", json={"title": "Descartável"}, headers=_auth(_ed(scenario))).json()
    pid = res["path_id"]
    r = client.delete(f"/api/paths/{pid}", headers=_auth(_ed(scenario)))
    assert r.status_code == 200 and r.json()["deleted"] is True
    assert client.get(f"/api/paths/{pid}", headers=_auth(_ed(scenario))).status_code == 404


def test_discard_requires_owner(scenario):
    intruder = create_access_token({"id": 999999, "role": "educator", "email": "x@x"})
    assert client.delete(f"/api/paths/{scenario['path']}", headers=_auth(intruder)).status_code == 403


# --- agent-backed (injected, offline) ---

def test_suggest_objectives_uses_agent(scenario):
    _fake_agent_override()
    try:
        r = client.post(f"/api/paths/{scenario['path']}/suggest-objectives",
                        json={"context": "material"}, headers=_auth(_ed(scenario)))
        assert r.status_code == 200
        assert r.json()["specific"][0]["text"] == "esp 1"
    finally:
        _clear_override()


def test_suggest_topics_uses_agent(scenario):
    _fake_agent_override()
    try:
        r = client.post(f"/api/paths/{scenario['path']}/suggest-topics",
                        json={"context": "material", "objectives": "x"}, headers=_auth(_ed(scenario)))
        assert r.status_code == 200
        assert len(r.json()["topics"]) == 2
    finally:
        _clear_override()


def test_upload_source_uses_agent(scenario):
    _fake_agent_override()
    try:
        r = client.post("/api/sources",
                        files={"file": ("m.txt", b"conteudo do material", "text/plain")},
                        headers=_auth(_ed(scenario)))
        assert r.status_code == 200
        assert "análise" in r.json()["analysis"]
    finally:
        _clear_override()


# --- #22 Source persistence ---

def test_upload_source_persists_to_db_and_minio(scenario):
    """POST /sources must save a row in sources (storage_ref, filename) and return source_id."""
    _fake_agent_override()
    try:
        r = client.post("/api/sources",
                        files={"file": ("doc.txt", b"material educacional", "text/plain")},
                        headers=_auth(_ed(scenario)))
        assert r.status_code == 200
        body = r.json()
        assert "source_id" in body
        assert isinstance(body["source_id"], int)
        # Row must be in the DB
        with engine.connect() as conn:
            row = conn.execute(
                text("SELECT filename, storage_ref FROM sources WHERE id=:id"),
                {"id": body["source_id"]}
            ).mappings().fetchone()
        assert row is not None
        assert row["filename"] == "doc.txt"
        assert "sources/" in row["storage_ref"]
    finally:
        _clear_override()


def test_create_path_links_source(scenario):
    """POST /paths with source_id must update sources.course_id."""
    _fake_agent_override()
    try:
        # Upload source first
        r = client.post("/api/sources",
                        files={"file": ("a.txt", b"x", "text/plain")},
                        headers=_auth(_ed(scenario)))
        source_id = r.json()["source_id"]

        # Create path with source_id
        r2 = client.post("/api/paths",
                         json={"title": "Trilha com fonte", "source_id": source_id},
                         headers=_auth(_ed(scenario)))
        assert r2.status_code == 200

        # source.course_id must now be set
        with engine.connect() as conn:
            row = conn.execute(
                text("SELECT course_id FROM sources WHERE id=:id"), {"id": source_id}
            ).mappings().fetchone()
        assert row["course_id"] is not None
    finally:
        _clear_override()
