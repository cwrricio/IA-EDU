"""Admin role (super-user): an admin passes every role gate — they can do everything
an educator or learner can. Identity from the JWT (ADR-0013)."""
from fastapi.testclient import TestClient

from main import app
from services.auth import create_access_token, require_role
from fastapi import HTTPException
import pytest

client = TestClient(app)


def _auth(tok):
    return {"Authorization": f"Bearer {tok}"}


def _admin_token():
    return create_access_token({"id": 999999, "role": "admin", "email": "admin@mentoria.edu"})


def _call(checker, user):
    # require_role returns a dependency `_checker(user=Depends(...))`; call it directly with user
    return checker(user=user)


def test_require_role_lets_admin_through_any_gate():
    checker = require_role("educator")
    user = {"id": 1, "role": "admin", "email": "admin@mentoria.edu"}
    # admin is a super-user — passes an educator-only gate
    assert _call(checker, user) == user


def test_admin_passes_educator_only_endpoint():
    # /api/my/paths is educator-gated; an admin must be allowed (super-user)
    r = client.get("/api/my/paths", headers=_auth(_admin_token()))
    assert r.status_code == 200


def test_admin_passes_learner_only_gate():
    checker = require_role("learner")
    user = {"id": 1, "role": "admin", "email": "admin@mentoria.edu"}
    assert _call(checker, user) == user


def test_admin_sees_all_educators_paths(scenario):
    # the scenario's path is owned by its educator; admin (a different user) must see it
    r = client.get("/api/my/paths", headers=_auth(_admin_token()))
    assert r.status_code == 200
    assert any(p["id"] == scenario["path"] for p in r.json()["paths"])


def test_non_admin_still_blocked_on_wrong_role():
    checker = require_role("educator")
    user = {"id": 2, "role": "learner", "email": "l@x"}
    with pytest.raises(HTTPException) as exc:
        _call(checker, user)
    assert exc.value.status_code == 403
