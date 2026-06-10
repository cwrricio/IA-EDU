"""Macro Agent (#13/#14/#15) — Approach Affinity, Clustering Runs, Educator Briefings.
Affinity is deterministic; briefings + clustering use an injected fake Agent."""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from main import app
from services.auth import create_access_token
from services.db import engine

client = TestClient(app)


def _auth(tok):
    return {"Authorization": f"Bearer {tok}"}


def _educator_token(scenario):
    return create_access_token({"id": scenario["educator"], "role": "educator", "email": "e_runtime@test.local"})


def _learner_token(scenario):
    return create_access_token({"id": scenario["learner"], "role": "learner", "email": "t_runtime@test.local"})


# ── helpers ────────────────────────────────────────────────────────────────────

def _seed_attempts(scenario, *, cycle0_approach, cycle0_passed, cycle1_approach=None, cycle1_passed=None):
    """Insert attempt rows so that affinity tests have history."""
    with engine.begin() as conn:
        conn.execute(text("""
            INSERT INTO attempts (enrollment_id, block_id, cycle_number, approach_description, evaluative_score, passed, paid_by_user_id)
            VALUES (:e, :b, 0, :ap, :sc, :p, :u)
        """), {"e": scenario["enrollment"], "b": scenario["block"], "ap": cycle0_approach,
               "sc": 0.4, "p": cycle0_passed, "u": scenario["educator"]})
        if cycle1_approach is not None:
            conn.execute(text("""
                INSERT INTO attempts (enrollment_id, block_id, cycle_number, approach_description, evaluative_score, passed, paid_by_user_id)
                VALUES (:e, :b, 1, :ap, :sc, :p, :u)
            """), {"e": scenario["enrollment"], "b": scenario["block"], "ap": cycle1_approach,
                   "sc": 0.7, "p": cycle1_passed, "u": scenario["educator"]})


# ── #13 Approach Affinity (deterministic) ──────────────────────────────────────

def test_update_affinity_records_passed_approach(scenario):
    from services import macro_service
    macro_service.update_affinity(scenario["learner"], "exemplos do mundo real", passed=True)
    aff = macro_service.get_affinity(scenario["learner"])
    assert aff is not None
    assert "exemplos do mundo real" in aff["approaches"]
    assert aff["approaches"]["exemplos do mundo real"]["passed"] == 1


def test_update_affinity_records_failed_approach(scenario):
    from services import macro_service
    macro_service.update_affinity(scenario["learner"], "passo a passo", passed=False)
    aff = macro_service.get_affinity(scenario["learner"])
    assert aff["approaches"]["passo a passo"]["failed"] == 1


def test_update_affinity_accumulates(scenario):
    from services import macro_service
    macro_service.update_affinity(scenario["learner"], "analogias", passed=True)
    macro_service.update_affinity(scenario["learner"], "analogias", passed=False)
    aff = macro_service.get_affinity(scenario["learner"])
    entry = aff["approaches"]["analogias"]
    assert entry["passed"] == 1 and entry["failed"] == 1


def test_update_affinity_preferred_and_avoided_lists(scenario):
    from services import macro_service
    macro_service.update_affinity(scenario["learner"], "exemplos", passed=True)
    macro_service.update_affinity(scenario["learner"], "exemplos", passed=True)
    macro_service.update_affinity(scenario["learner"], "passo a passo", passed=False)
    aff = macro_service.get_affinity(scenario["learner"])
    assert "exemplos" in aff["preferred"]
    assert "passo a passo" in aff["avoided"]


def test_get_affinity_returns_none_for_unknown_learner():
    from services import macro_service
    assert macro_service.get_affinity(999999) is None


# ── #13 Affinity feeds regeneration ──────────────────────────────────────────

def test_affinity_feeds_regen_prefers_winning_approach(scenario):
    """A `preferred` approach (from affinity) that hasn't been tried is picked first."""
    import asyncio
    from services.authoring_agent import AuthoringAgent
    from services import macro_service

    # Seed affinity so "analogias do cotidiano" becomes preferred (2 passes)
    macro_service.update_affinity(scenario["learner"], "analogias do cotidiano", passed=True)
    macro_service.update_affinity(scenario["learner"], "analogias do cotidiano", passed=True)
    aff = macro_service.get_affinity(scenario["learner"])
    assert "analogias do cotidiano" in aff["preferred"]

    # Stub the LLM call so no network — assert the chosen approach is the preferred one
    agent = AuthoringAgent("fake-key-ok")

    async def _fake_generate(topic, objectives, context=""):
        return {"conteudo": [{"titulo": "x", "paragrafo": "y"}]}
    agent.generate_block = _fake_generate

    out = asyncio.run(agent.regenerate_block("Tópico", "", tried=[], preferred=aff["preferred"]))
    assert out["approach"] == "analogias do cotidiano"


def test_regen_falls_back_when_no_affinity(scenario):
    """With no preferred approaches, regeneration uses the default sanfona order."""
    import asyncio
    from services.authoring_agent import AuthoringAgent

    agent = AuthoringAgent("fake-key-ok")

    async def _fake_generate(topic, objectives, context=""):
        return {}
    agent.generate_block = _fake_generate

    out = asyncio.run(agent.regenerate_block("Tópico", "", tried=[], preferred=[]))
    assert out["approach"] == AuthoringAgent.REGEN_APPROACHES[0]


# ── #15 Briefings ──────────────────────────────────────────────────────────────

def test_save_briefing_upserts_learner_alert(scenario):
    from services import macro_service
    macro_service.save_briefing(scenario["class"], scenario["learner"], scenario["block"],
                                "Aluno está travado na abordagem X. Sugestão: interação síncrona.")
    with engine.connect() as conn:
        row = conn.execute(text(
            "SELECT briefing, resolved FROM learner_alerts WHERE learner_id=:l AND block_id=:b",
        ), {"l": scenario["learner"], "b": scenario["block"]}).mappings().fetchone()
    assert row is not None
    assert "travado" in row["briefing"]
    assert row["resolved"] is False


def test_save_briefing_updates_in_place(scenario):
    from services import macro_service
    macro_service.save_briefing(scenario["class"], scenario["learner"], scenario["block"], "v1")
    macro_service.save_briefing(scenario["class"], scenario["learner"], scenario["block"], "v2")
    with engine.connect() as conn:
        rows = conn.execute(text(
            "SELECT COUNT(*), MAX(briefing) FROM learner_alerts WHERE learner_id=:l AND block_id=:b",
        ), {"l": scenario["learner"], "b": scenario["block"]}).fetchone()
    assert rows[0] == 1  # only one row (upsert)
    assert rows[1] == "v2"


# ── #14 Clustering Run ─────────────────────────────────────────────────────────

def test_save_clustering_run_persists(scenario):
    from services import macro_service
    clusters = [
        {"label": "real-world", "approach_ids": []},
        {"label": "guided-steps", "approach_ids": []},
    ]
    run_id = macro_service.save_clustering_run(clusters, notes="test run")
    with engine.connect() as conn:
        labels = [r[0] for r in conn.execute(text(
            "SELECT label FROM approach_clusters WHERE clustering_run_id=:r ORDER BY label"
        ), {"r": run_id}).all()]
    assert "real-world" in labels
    assert "guided-steps" in labels


# ── endpoints ──────────────────────────────────────────────────────────────────

def test_briefings_endpoint_returns_active_alerts(scenario):
    from services import macro_service
    macro_service.save_briefing(scenario["class"], scenario["learner"], scenario["block"],
                                "Aluno precisa de suporte.")
    r = client.get("/api/my/briefings", headers=_auth(_educator_token(scenario)))
    assert r.status_code == 200
    body = r.json()
    assert "briefings" in body
    assert any(b["learner_id"] == scenario["learner"] for b in body["briefings"])


def test_briefings_endpoint_requires_educator(scenario):
    r = client.get("/api/my/briefings", headers=_auth(_learner_token(scenario)))
    assert r.status_code == 403


def test_briefings_endpoint_requires_auth():
    assert client.get("/api/my/briefings").status_code == 401


def test_resolve_briefing(scenario):
    from services import macro_service
    macro_service.save_briefing(scenario["class"], scenario["learner"], scenario["block"], "texto")
    with engine.connect() as conn:
        alert_id = conn.execute(text(
            "SELECT id FROM learner_alerts WHERE learner_id=:l AND block_id=:b"
        ), {"l": scenario["learner"], "b": scenario["block"]}).scalar()
    r = client.patch(f"/api/briefings/{alert_id}/resolve",
                     headers=_auth(_educator_token(scenario)))
    assert r.status_code == 200
    with engine.connect() as conn:
        resolved = conn.execute(text(
            "SELECT resolved FROM learner_alerts WHERE id=:id"), {"id": alert_id}).scalar()
    assert resolved is True


def test_resolve_briefing_rejects_non_owner(scenario):
    """An educator cannot resolve an alert from another educator's class (ADR-0013)."""
    from services import macro_service
    macro_service.save_briefing(scenario["class"], scenario["learner"], scenario["block"], "texto")
    with engine.connect() as conn:
        alert_id = conn.execute(text(
            "SELECT id FROM learner_alerts WHERE learner_id=:l AND block_id=:b"
        ), {"l": scenario["learner"], "b": scenario["block"]}).scalar()
    intruder = create_access_token({"id": 999999, "role": "educator", "email": "x@x"})
    r = client.patch(f"/api/briefings/{alert_id}/resolve", headers=_auth(intruder))
    assert r.status_code == 404
    with engine.connect() as conn:
        resolved = conn.execute(text(
            "SELECT resolved FROM learner_alerts WHERE id=:id"), {"id": alert_id}).scalar()
    assert resolved is False  # untouched
