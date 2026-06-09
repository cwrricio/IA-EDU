"""Per-(Learner, Block) run-state machine (ADR-0010). TDD."""
from services.runtime import transition


def test_alta_diagnosis_skips_to_summary():
    assert transition("not_started", "diagnosed", profile="alta") == "skipped_alta"


def test_non_alta_diagnosis_enters_content():
    assert transition("not_started", "diagnosed", profile="regular") == "in_content"
    assert transition("not_started", "diagnosed", profile="dificuldade") == "in_content"


def test_content_leads_to_evaluative():
    assert transition("in_content", "finished_content") == "awaiting_evaluative"


def test_passing_evaluative_passes_block():
    assert transition("awaiting_evaluative", "evaluated", passed=True) == "passed"


def test_failing_evaluative_triggers_regeneration():
    assert transition("awaiting_evaluative", "evaluated", passed=False) == "regenerating"


def test_regeneration_loops_back_to_evaluative():
    # unbounded (ADR-0007): a retook regeneration returns to the evaluative gate
    assert transition("regenerating", "retook") == "awaiting_evaluative"


def test_summary_completes_block():
    assert transition("passed", "viewed_summary") == "completed"
    assert transition("skipped_alta", "viewed_summary") == "completed"
