"""Path lifecycle (#10): archive/restore a published Path, and the effects on learners
(archived hides from the learner catalog and blocks new joins)."""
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


def _status(path_id):
    with engine.connect() as c:
        return c.execute(text("SELECT status FROM learning_paths WHERE id=:p"), {"p": path_id}).scalar()


def test_archive_and_restore_endpoint(scenario):
    r = client.put(f"/api/paths/{scenario['path']}/status", json={"status": "archived"}, headers=_auth(_ed(scenario)))
    assert r.status_code == 200 and r.json()["status"] == "archived"
    assert _status(scenario["path"]) == "archived"

    r2 = client.put(f"/api/paths/{scenario['path']}/status", json={"status": "published"}, headers=_auth(_ed(scenario)))
    assert r2.status_code == 200 and _status(scenario["path"]) == "published"


def test_status_endpoint_rejects_unknown_status(scenario):
    r = client.put(f"/api/paths/{scenario['path']}/status", json={"status": "bogus"}, headers=_auth(_ed(scenario)))
    assert r.status_code == 400


def test_status_endpoint_requires_owner(scenario):
    intruder = create_access_token({"id": 999999, "role": "educator", "email": "x@x"})
    r = client.put(f"/api/paths/{scenario['path']}/status", json={"status": "archived"}, headers=_auth(intruder))
    assert r.status_code == 403


def test_delete_published_path(scenario):
    from services import authoring_service
    authoring_service.publish_path(scenario["path"])
    authoring_service.discard_path(scenario["path"])
    assert _status(scenario["path"]) is None  # gone


def test_delete_path_with_learner_run_data(scenario):
    """Regression (#1): deleting a Path whose blocks have learner attempts/profiles/run-states
    must succeed (block_id FKs cascade) — previously it raised a FK violation (surfaced as a
    browser CORS error masking the 500)."""
    from services import authoring_service
    from services.runtime_service import submit_diagnostic, submit_evaluative
    submit_diagnostic(scenario["enrollment"], scenario["block"], [3, 3, 3, 3])
    submit_evaluative(scenario["enrollment"], scenario["block"], [1] * 10)  # creates an attempt
    with engine.connect() as c:
        assert c.execute(text("SELECT count(*) FROM attempts WHERE block_id=:b"),
                         {"b": scenario["block"]}).scalar() >= 1
    authoring_service.discard_path(scenario["path"])
    assert _status(scenario["path"]) is None
    with engine.connect() as c:
        assert c.execute(text("SELECT count(*) FROM attempts WHERE block_id=:b"),
                         {"b": scenario["block"]}).scalar() == 0  # cascaded


def test_archived_path_blocks_new_join(scenario):
    from services import class_service, authoring_service
    share = class_service.ensure_class_with_code(scenario["path"], scenario["educator"])
    authoring_service.set_path_status(scenario["path"], "archived")
    # a fresh learner tries to join with the code
    with engine.begin() as c:
        new_learner = c.execute(text(
            "INSERT INTO users (username,email,password_hash,role) "
            "VALUES ('L2','l2_lifecycle@test.local','x','learner') RETURNING id")).scalar()
    try:
        res = class_service.join_by_code(new_learner, share["access_code"])
        assert "error" in res and "arquiv" in res["error"].lower()
    finally:
        with engine.begin() as c:
            c.execute(text("DELETE FROM enrollments WHERE learner_id=:u"), {"u": new_learner})
            c.execute(text("DELETE FROM users WHERE id=:u"), {"u": new_learner})
