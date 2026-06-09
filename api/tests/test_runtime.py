"""Adaptive runtime — pure logic (ADR-0004/0007/0010). Driven by TDD."""
from services.runtime import band_profile, route, evaluative_passed, score_quiz


def test_high_diagnostic_score_bands_alta():
    assert band_profile(95) == "alta"


def test_mid_diagnostic_score_bands_regular():
    assert band_profile(75) == "regular"


def test_low_diagnostic_score_bands_dificuldade():
    assert band_profile(40) == "dificuldade"


def test_band_boundaries():
    assert band_profile(90) == "alta"          # >=90
    assert band_profile(89) == "regular"
    assert band_profile(60) == "regular"       # >=60
    assert band_profile(59) == "dificuldade"


def test_alta_routes_skip():
    assert route("alta") == "skip"


def test_regular_and_dificuldade_route_traverse():
    assert route("regular") == "traverse"
    assert route("dificuldade") == "traverse"


def test_evaluative_pass_line_is_60():
    assert evaluative_passed(60) is True
    assert evaluative_passed(59) is False
    assert evaluative_passed(100) is True


def test_score_quiz_all_correct_is_100():
    assert score_quiz([0, 1, 2], [0, 1, 2]) == 100


def test_score_quiz_partial():
    assert round(score_quiz([0, 1, 2], [0, 1, 3]), 1) == 66.7


def test_score_quiz_empty_key_is_zero():
    assert score_quiz([], []) == 0
