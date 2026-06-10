"""Runtime service — integration (real Postgres) through the public interface (#10/#11)."""
from sqlalchemy import text

from services.db import engine
from services.runtime_service import submit_diagnostic, submit_evaluative, regenerate


def test_diagnostic_all_correct_bands_alta_and_persists(scenario):
    result = submit_diagnostic(scenario["enrollment"], scenario["block"], [0, 1, 2, 3])

    assert result["profile"] == "alta"
    assert result["route"] == "skip"

    with engine.connect() as conn:
        band = conn.execute(
            text("SELECT band FROM block_profiles WHERE enrollment_id=:e AND block_id=:b"),
            {"e": scenario["enrollment"], "b": scenario["block"]},
        ).scalar()
    assert band == "alta"


def test_diagnostic_cannot_be_retaken(scenario):
    """The diagnostic is once-per-block (#16): a second submit returns the first Profile."""
    first = submit_diagnostic(scenario["enrollment"], scenario["block"], [0, 1, 2, 3])  # alta
    assert first["profile"] == "alta" and not first.get("already_diagnosed")
    # try to game it with all-wrong answers — must NOT change the band/score
    second = submit_diagnostic(scenario["enrollment"], scenario["block"], [3, 3, 3, 3])
    assert second["already_diagnosed"] is True
    assert second["profile"] == "alta"
    assert second["score"] == first["score"]


def test_passing_evaluative_records_passed_attempt(scenario):
    submit_diagnostic(scenario["enrollment"], scenario["block"], [3, 3, 3, 3])  # dificuldade -> traverses
    result = submit_evaluative(scenario["enrollment"], scenario["block"], [0] * 10)  # all correct -> pass

    assert result["passed"] is True
    assert result["state"] == "passed"

    with engine.connect() as conn:
        n = conn.execute(text(
            "SELECT count(*) FROM attempts WHERE enrollment_id=:e AND block_id=:b AND passed=true"),
            {"e": scenario["enrollment"], "b": scenario["block"]}).scalar()
    assert n == 1


def test_failing_evaluative_regenerates_and_is_unbounded(scenario):
    submit_diagnostic(scenario["enrollment"], scenario["block"], [3, 3, 3, 3])
    r1 = submit_evaluative(scenario["enrollment"], scenario["block"], [1] * 10)  # all wrong -> fail
    assert r1["passed"] is False
    assert r1["state"] == "regenerating"

    r2 = submit_evaluative(scenario["enrollment"], scenario["block"], [1] * 10)  # fail again — no cap
    assert r2["cycle"] == 1  # second attempt; unbounded loop continues

    with engine.connect() as conn:
        n = conn.execute(text(
            "SELECT count(*) FROM attempts WHERE enrollment_id=:e AND block_id=:b AND passed=false"),
            {"e": scenario["enrollment"], "b": scenario["block"]}).scalar()
    assert n == 2


def test_regeneration_persists_snapshot_and_approach(scenario):
    submit_diagnostic(scenario["enrollment"], scenario["block"], [3, 3, 3, 3])
    submit_evaluative(scenario["enrollment"], scenario["block"], [1] * 10)  # fail -> regenerating

    res = regenerate(scenario["enrollment"], scenario["block"],
                     lambda tried: {"approach": "mundo-real", "block": {"conteudo": [{"titulo": "X"}]}})
    assert res["approach"] == "mundo-real"

    with engine.connect() as conn:
        row = conn.execute(text(
            """SELECT approach_description, content_snapshot FROM attempts
               WHERE enrollment_id=:e AND block_id=:b AND content_snapshot IS NOT NULL
               ORDER BY cycle_number DESC LIMIT 1"""),
            {"e": scenario["enrollment"], "b": scenario["block"]}).mappings().first()
    assert row["approach_description"] == "mundo-real"
    assert row["content_snapshot"]["conteudo"][0]["titulo"] == "X"


def test_regeneration_passes_prior_approaches_to_diversify(scenario):
    submit_diagnostic(scenario["enrollment"], scenario["block"], [3, 3, 3, 3])
    submit_evaluative(scenario["enrollment"], scenario["block"], [1] * 10)
    regenerate(scenario["enrollment"], scenario["block"],
               lambda tried: {"approach": "passo-a-passo", "block": {}})

    seen = {}

    def gen(tried):
        seen["tried"] = tried
        return {"approach": "mundo-real", "block": {}}

    regenerate(scenario["enrollment"], scenario["block"], gen)
    assert "passo-a-passo" in seen["tried"]  # sanfona: don't repeat a failed approach


def test_regeneration_reopens_for_a_new_attempt(scenario):
    """After regenerating, the learner returns to awaiting_evaluative (ADR-0007 loop)."""
    submit_diagnostic(scenario["enrollment"], scenario["block"], [3, 3, 3, 3])
    submit_evaluative(scenario["enrollment"], scenario["block"], [1] * 10)  # fail -> regenerating

    res = regenerate(scenario["enrollment"], scenario["block"],
                     lambda tried: {"approach": "mundo-real", "block": {}})
    assert res["state"] == "awaiting_evaluative"

    with engine.connect() as conn:
        state = conn.execute(text(
            "SELECT state FROM block_run_states WHERE enrollment_id=:e AND block_id=:b"),
            {"e": scenario["enrollment"], "b": scenario["block"]}).scalar()
    assert state == "awaiting_evaluative"


def test_regeneration_attributes_cost_to_the_educator(scenario):
    """ADR-0011: regeneration spends the Educator's key — the Attempt is paid by them."""
    submit_diagnostic(scenario["enrollment"], scenario["block"], [3, 3, 3, 3])
    submit_evaluative(scenario["enrollment"], scenario["block"], [1] * 10)

    regenerate(scenario["enrollment"], scenario["block"],
               lambda tried: {"approach": "mundo-real", "block": {}},
               paid_by_user_id=scenario["educator"])

    with engine.connect() as conn:
        paid = conn.execute(text(
            """SELECT paid_by_user_id FROM attempts
               WHERE enrollment_id=:e AND block_id=:b AND content_snapshot IS NOT NULL
               ORDER BY cycle_number DESC LIMIT 1"""),
            {"e": scenario["enrollment"], "b": scenario["block"]}).scalar()
    assert paid == scenario["educator"]


def test_tried_approaches_lists_prior_descriptions(scenario):
    submit_diagnostic(scenario["enrollment"], scenario["block"], [3, 3, 3, 3])
    submit_evaluative(scenario["enrollment"], scenario["block"], [1] * 10)
    regenerate(scenario["enrollment"], scenario["block"],
               lambda tried: {"approach": "passo-a-passo", "block": {}})

    from services.runtime_service import tried_approaches
    assert tried_approaches(scenario["enrollment"], scenario["block"]) == ["passo-a-passo"]


def test_get_block_returns_stages_without_leaking_answers(scenario):
    """The learner view carries questions + alternatives but NEVER the answer key."""
    from services.runtime_service import get_block_for_learner

    view = get_block_for_learner(scenario["enrollment"], scenario["block"])
    assert view["block"]["id"] == scenario["block"]
    assert view["state"] == "not_started"

    quiz_stages = [s for s in view["stages"] if s["quiz"]]
    assert len(quiz_stages) == 2  # diagnostic + evaluative
    for s in quiz_stages:
        for q in s["quiz"]["questions"]:
            assert "answer_index" not in q          # never leak the key
            assert len(q["alternatives"]) == 4


def test_get_block_reflects_run_state_after_diagnostic(scenario):
    from services.runtime_service import get_block_for_learner

    submit_diagnostic(scenario["enrollment"], scenario["block"], [0, 1, 2, 3])  # all correct -> alta
    view = get_block_for_learner(scenario["enrollment"], scenario["block"])
    assert view["profile"]["band"] == "alta"
    assert view["state"] == "skipped_alta"


def test_get_block_unknown_returns_none(scenario):
    from services.runtime_service import get_block_for_learner
    assert get_block_for_learner(scenario["enrollment"], 999999999) is None


# --- #6 sanfona: regeneration seeds from the prior artifact and never drops laminas ---

def _add_content_slide(block_id, title, body, order):
    with engine.begin() as conn:
        conn.execute(text(
            "INSERT INTO slides (block_id, sort_order, stage_type, title, body) "
            "VALUES (:b,:o,'conteudo',:t,:body)"),
            {"b": block_id, "o": order, "t": title, "body": body})


def test_prior_artifact_reconstructs_base_version(scenario):
    from services.runtime_service import prior_artifact
    _add_content_slide(scenario["block"], "Página A", "corpo A", 5)
    _add_content_slide(scenario["block"], "Página B", "corpo B", 6)
    art = prior_artifact(scenario["enrollment"], scenario["block"])
    titles = [p["titulo"] for p in art["conteudo"]]
    assert titles == ["Página A", "Página B"]


def test_prior_artifact_returns_latest_snapshot(scenario):
    from services.runtime_service import prior_artifact
    submit_diagnostic(scenario["enrollment"], scenario["block"], [3, 3, 3, 3])
    submit_evaluative(scenario["enrollment"], scenario["block"], [1] * 10)
    regenerate(scenario["enrollment"], scenario["block"],
               lambda tried: {"approach": "x", "block": {"conteudo": [{"titulo": "SNAP"}]}})
    art = prior_artifact(scenario["enrollment"], scenario["block"])
    assert art["conteudo"][0]["titulo"] == "SNAP"


# --- #4 sequential blocks + prerequisite toggle ---

def _add_block(path_id, order, title="B2"):
    with engine.begin() as conn:
        return conn.execute(text(
            "INSERT INTO blocks (learning_path_id, sort_order, title) VALUES (:p,:o,:t) RETURNING id"),
            {"p": path_id, "o": order, "t": title}).scalar()


def _set_state(enrollment_id, block_id, state):
    with engine.begin() as conn:
        conn.execute(text(
            "INSERT INTO block_run_states (enrollment_id, block_id, state) VALUES (:e,:b,:s) "
            "ON CONFLICT (enrollment_id, block_id) DO UPDATE SET state=:s"),
            {"e": enrollment_id, "b": block_id, "s": state})


def test_second_block_locked_until_first_done(scenario):
    from services.runtime_service import list_blocks_for_learner, block_locked
    b2 = _add_block(scenario["path"], 1)
    listing = list_blocks_for_learner(scenario["enrollment"])
    second = next(b for b in listing["blocks"] if b["id"] == b2)
    assert second["locked"] is True
    assert block_locked(scenario["enrollment"], b2) is True

    _set_state(scenario["enrollment"], scenario["block"], "passed")  # finish block 1
    assert block_locked(scenario["enrollment"], b2) is False
    listing2 = list_blocks_for_learner(scenario["enrollment"])
    assert next(b for b in listing2["blocks"] if b["id"] == b2)["locked"] is False


def test_prerequisite_toggle_off_unlocks_all(scenario):
    from services.runtime_service import block_locked
    from services.authoring_service import set_requires_prerequisite
    b2 = _add_block(scenario["path"], 1)
    assert block_locked(scenario["enrollment"], b2) is True
    set_requires_prerequisite(scenario["path"], False)
    assert block_locked(scenario["enrollment"], b2) is False


def test_first_block_never_locked(scenario):
    from services.runtime_service import block_locked
    assert block_locked(scenario["enrollment"], scenario["block"]) is False


def test_done_block_stays_open_even_if_predecessor_unfinished(scenario):
    """A block the learner already finished is always revisitable, never re-locked."""
    from services.runtime_service import block_locked
    b2 = _add_block(scenario["path"], 1)
    _set_state(scenario["enrollment"], b2, "passed")  # b2 done, but b1 (predecessor) is not
    assert block_locked(scenario["enrollment"], b2) is False


def test_content_callouts_served_to_learner(scenario):
    """#15: a content page's Revise/Aprofunde callouts persist and reach the learner view."""
    from services.authoring_service import persist_block
    from services.runtime_service import get_block_for_learner
    block_json = {
        "problematizacao": {"titulo": "P", "conteudo": "c"},
        "objetivos": {"titulo": "O", "objetivos": ["a"]},
        "diagnostico": {"titulo": "D", "perguntas": []},
        "conteudo": [{"titulo": "C1", "paragrafo": "p", "callouts": [
            {"kind": "revise", "titulo": "Revise", "itens": ["q1", "q2"]},
            {"kind": "aprofunde", "titulo": "Aprofunde", "itens": ["q3"]}]}],
        "block_recap": {"titulo": "R", "conteudo": "r"},
        "avaliativo": {"titulo": "A", "perguntas": []},
        "block_summary": {"titulo": "S", "conteudo": "s"},
    }
    with engine.begin() as conn:
        persist_block(conn, scenario["path"], 7, None, "Bloco Callout", block_json)
    with engine.connect() as conn:
        bid = conn.execute(text("SELECT id FROM blocks WHERE learning_path_id=:p AND title='Bloco Callout'"),
                           {"p": scenario["path"]}).scalar()
    view = get_block_for_learner(scenario["enrollment"], bid)
    page = next(s for s in view["stages"] if s["stage_type"] == "conteudo")
    assert page["callouts"][0]["kind"] == "revise"
    assert page["callouts"][0]["itens"] == ["q1", "q2"]
    assert page["callouts"][1]["kind"] == "aprofunde"


def test_enforce_sanfona_never_drops_prior_laminas():
    """The accordion invariant: a regenerated block with fewer pages keeps the prior ones."""
    from services.authoring_agent import AuthoringAgent
    prior = {"problematizacao": {"titulo": "FIXA"},
             "conteudo": [{"titulo": "P1"}, {"titulo": "P2"}, {"titulo": "P3"}]}
    regenerated = {"conteudo": [{"titulo": "NOVA"}], "problematizacao": {"titulo": "TENTOU MUDAR"}}
    out = AuthoringAgent._enforce_sanfona(regenerated, prior)
    titles = [p["titulo"] for p in out["conteudo"]]
    assert titles == ["P1", "P2", "P3", "NOVA"]      # nothing removed, new appended
    assert out["problematizacao"]["titulo"] == "FIXA"  # problematização is fixed
