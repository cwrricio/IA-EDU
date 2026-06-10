"""Macro Agent service (#13/#14/#15) — deterministic Approach Affinity tracking,
briefing persistence, and clustering run persistence. The LLM-backed parts
(generate_briefing, cluster_approaches) live in macro_agent.py."""
import json

from sqlalchemy import text

from services.db import engine


# ── #13 Approach Affinity ──────────────────────────────────────────────────────

def get_affinity(learner_id: int) -> dict | None:
    """Current approach affinity for a learner, or None if not yet built."""
    with engine.connect() as c:
        row = c.execute(
            text("SELECT affinity FROM approach_affinity WHERE learner_id=:l"),
            {"l": learner_id},
        ).scalar()
        if row is None:
            return None
        return row if isinstance(row, dict) else json.loads(row)


def update_affinity(learner_id: int, approach: str, passed: bool) -> None:
    """Record whether `approach` worked for `learner_id`.
    Deterministic: no LLM — just tallies passed/failed per approach and derives
    `preferred` (>50 % pass rate, ≥2 attempts) and `avoided` (0 % pass rate, ≥2 attempts)."""
    with engine.begin() as c:
        row = c.execute(
            text("SELECT affinity FROM approach_affinity WHERE learner_id=:l"),
            {"l": learner_id},
        ).scalar()
        if row is None:
            aff = {"approaches": {}, "preferred": [], "avoided": []}
        else:
            aff = row if isinstance(row, dict) else json.loads(row)

        entry = aff["approaches"].setdefault(approach, {"passed": 0, "failed": 0})
        if passed:
            entry["passed"] += 1
        else:
            entry["failed"] += 1

        # re-derive preferred / avoided from full history
        preferred, avoided = [], []
        for ap, e in aff["approaches"].items():
            total = e["passed"] + e["failed"]
            rate = e["passed"] / total if total else 0.0
            if total >= 2 and rate > 0.5:
                preferred.append(ap)
            elif rate == 0.0 and total >= 1:
                avoided.append(ap)
        aff["preferred"] = preferred
        aff["avoided"] = avoided

        payload = json.dumps(aff)
        c.execute(text("""
            INSERT INTO approach_affinity (learner_id, affinity)
            VALUES (:l, CAST(:a AS JSONB))
            ON CONFLICT (learner_id) DO UPDATE SET affinity=CAST(:a AS JSONB), updated_at=now()
        """), {"l": learner_id, "a": payload})


# ── #15 Briefings ──────────────────────────────────────────────────────────────

def save_briefing(class_id: int, learner_id: int, block_id: int, briefing: str) -> int:
    """Upsert a living educator alert for a struggling learner (in-place update)."""
    with engine.begin() as c:
        return c.execute(text("""
            INSERT INTO learner_alerts (class_id, learner_id, block_id, briefing)
            VALUES (:ci, :l, :b, :br)
            ON CONFLICT (class_id, learner_id, block_id)
            DO UPDATE SET briefing=:br, resolved=false, updated_at=now()
            RETURNING id
        """), {"ci": class_id, "l": learner_id, "b": block_id, "br": briefing}).scalar()


def get_briefings_for_educator(educator_id: int) -> list[dict]:
    """Active (unresolved) alerts across all classes the educator created."""
    with engine.connect() as c:
        rows = c.execute(text("""
            SELECT la.id, la.class_id, la.learner_id, la.block_id, la.briefing,
                   la.updated_at, u.email AS learner_email,
                   b.title AS block_title, lp.title AS path_title
            FROM learner_alerts la
            JOIN classes cl ON cl.id = la.class_id
            JOIN users u ON u.id = la.learner_id
            JOIN blocks b ON b.id = la.block_id
            JOIN learning_paths lp ON lp.id = b.learning_path_id
            WHERE cl.created_by = :eid AND la.resolved = false
            ORDER BY la.updated_at DESC
        """), {"eid": educator_id}).mappings().fetchall()
        return [dict(r) for r in rows]


def resolve_briefing(alert_id: int, educator_id: int) -> bool:
    """Mark an alert as resolved. Ownership-scoped: only the educator who created the
    alert's class may resolve it (ADR-0013). Returns True if such an alert existed."""
    with engine.begin() as c:
        result = c.execute(text("""
            UPDATE learner_alerts la SET resolved=true
            FROM classes cl
            WHERE la.id=:id AND cl.id = la.class_id AND cl.created_by=:eid
            RETURNING la.id
        """), {"id": alert_id, "eid": educator_id}).scalar()
        return result is not None


# ── #14 Clustering Run ─────────────────────────────────────────────────────────

def save_clustering_run(clusters: list[dict], notes: str = None) -> int:
    """Persist a Clustering Run + its clusters. `clusters` is a list of
    {label, approach_ids: [attempt_id]}. Returns the clustering_run_id."""
    with engine.begin() as c:
        run_id = c.execute(
            text("INSERT INTO clustering_runs (notes) VALUES (:n) RETURNING id"),
            {"n": notes},
        ).scalar()
        for cl in clusters:
            cluster_id = c.execute(
                text("INSERT INTO approach_clusters (clustering_run_id, label) VALUES (:r,:l) RETURNING id"),
                {"r": run_id, "l": cl["label"]},
            ).scalar()
            for attempt_id in (cl.get("approach_ids") or []):
                c.execute(
                    text("INSERT INTO attempt_cluster_assignments (attempt_id, approach_cluster_id) VALUES (:a,:c) ON CONFLICT DO NOTHING"),
                    {"a": attempt_id, "c": cluster_id},
                )
        return run_id
