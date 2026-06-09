"""Adaptive runtime — deterministic logic (ADR-0004/0007/0010). No LLM here.
Built test-first."""


def band_profile(score_pct):
    if score_pct >= 90:
        return "alta"
    if score_pct >= 60:
        return "regular"
    return "dificuldade"


def route(profile):
    """Binary routing (ADR-0004): Alta skips this Block's content + Evaluative
    (to its Block Summary); Regular/Dificuldade traverse the content."""
    return "skip" if profile == "alta" else "traverse"


def evaluative_passed(score_pct):
    """Flat mastery floor (ADR-0010): >=60% passes, same for Regular and Dificuldade."""
    return score_pct >= 60


def score_quiz(selected, answer_key):
    """Percentage (0-100) of answers matching the key."""
    if not answer_key:
        return 0
    correct = sum(1 for s, k in zip(selected, answer_key) if s == k)
    return correct / len(answer_key) * 100
