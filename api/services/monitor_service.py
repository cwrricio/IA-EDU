"""Monitor service — class analytics for the educator's Monitorar screen (#21).
Reads block_profiles (diagnostic band) and attempts (pass/fail cycles) to build
per-path, per-block band distributions and per-learner attention flags.
"""
from sqlalchemy import text

from services.db import engine


def learner_performance(learner_id: int) -> dict:
    """A learner's own history/performance across enrolled trails: per-block band, pass
    state and attempt count. Deterministic read, no LLM."""
    with engine.connect() as c:
        enrollments = c.execute(text("""
            SELECT e.id AS enrollment_id, lp.id AS path_id, lp.title AS path_title
            FROM enrollments e
            JOIN classes cl ON cl.id = e.class_id
            JOIN learning_paths lp ON lp.id = cl.learning_path_id
            WHERE e.learner_id = :u ORDER BY e.id
        """), {"u": learner_id}).mappings().fetchall()

        trails = []
        totals = {"blocks": 0, "passed": 0}
        for e in enrollments:
            blocks = c.execute(text(
                "SELECT id, title, sort_order FROM blocks WHERE learning_path_id=:p ORDER BY sort_order"),
                {"p": e["path_id"]}).mappings().fetchall()
            block_rows = []
            for b in blocks:
                prof = c.execute(text(
                    "SELECT band FROM block_profiles WHERE enrollment_id=:e AND block_id=:b"),
                    {"e": e["enrollment_id"], "b": b["id"]}).scalar()
                att = c.execute(text(
                    "SELECT COUNT(*) AS n, bool_or(passed) AS passed FROM attempts "
                    "WHERE enrollment_id=:e AND block_id=:b"),
                    {"e": e["enrollment_id"], "b": b["id"]}).mappings().first()
                passed = bool(att["passed"])
                totals["blocks"] += 1
                totals["passed"] += 1 if passed else 0
                block_rows.append({"block_id": b["id"], "title": b["title"],
                                   "sort_order": b["sort_order"], "band": prof,
                                   "attempts": int(att["n"] or 0), "passed": passed})
            trails.append({"enrollment_id": e["enrollment_id"], "path_id": e["path_id"],
                           "path_title": e["path_title"],
                           "blocks_passed": sum(1 for x in block_rows if x["passed"]),
                           "blocks_total": len(block_rows), "blocks": block_rows})
        return {"trails": trails, "totals": totals}


def path_owner(path_id: int):
    """The educator who owns this Path (for the drill-down ownership check)."""
    with engine.connect() as c:
        return c.execute(text(
            "SELECT c.created_by FROM learning_paths lp JOIN courses c ON c.id=lp.course_id WHERE lp.id=:p"),
            {"p": path_id}).scalar()


def path_attempt_detail(path_id: int) -> dict:
    """Per-learner, per-block detail for one Path (#15/#21): every evaluative Attempt with
    its per-question breakdown — what was marked, and whether it was correct / incorrect /
    blank. Deterministic read (no LLM). Powers the Monitorar trail drill-down."""
    with engine.connect() as c:
        path = c.execute(text("SELECT title FROM learning_paths WHERE id=:p"), {"p": path_id}).mappings().first()
        rows = c.execute(text("""
            SELECT u.id AS learner_id, u.email,
                   b.id AS block_id, b.title AS block_title, b.sort_order,
                   a.cycle_number, a.evaluative_score, a.passed, a.answers, a.answer_key
            FROM enrollments e
            JOIN classes cl ON cl.id = e.class_id
            JOIN users u ON u.id = e.learner_id
            JOIN blocks b ON b.learning_path_id = cl.learning_path_id
            JOIN attempts a ON a.enrollment_id = e.id AND a.block_id = b.id
            WHERE cl.learning_path_id = :p AND a.answers IS NOT NULL
            ORDER BY u.email, b.sort_order, a.cycle_number
        """), {"p": path_id}).mappings().fetchall()

    learners = {}
    for r in rows:
        answers = r["answers"] or []
        key = r["answer_key"] or []
        questions, correct, incorrect, blank = [], 0, 0, 0
        for i, k in enumerate(key):
            sel = answers[i] if i < len(answers) else None
            if sel is None:
                status = "blank"; blank += 1
            elif sel == k:
                status = "correct"; correct += 1
            else:
                status = "incorrect"; incorrect += 1
            questions.append({"index": i, "selected": sel, "correct": k, "status": status})
        attempt = {"cycle": r["cycle_number"], "score": float(r["evaluative_score"] or 0),
                   "passed": bool(r["passed"]), "correct": correct, "incorrect": incorrect,
                   "blank": blank, "total": len(key), "questions": questions}

        lr = learners.setdefault(r["learner_id"], {"learner_id": r["learner_id"], "email": r["email"], "blocks": {}})
        blk = lr["blocks"].setdefault(r["block_id"], {"block_id": r["block_id"], "title": r["block_title"],
                                                      "sort_order": r["sort_order"], "attempts": []})
        blk["attempts"].append(attempt)

    out = []
    for lr in learners.values():
        lr["blocks"] = sorted(lr["blocks"].values(), key=lambda b: b["sort_order"])
        out.append(lr)
    out.sort(key=lambda x: x["email"])
    return {"path_id": path_id, "path_title": path["title"] if path else "", "learners": out}


def class_stats(educator_id: int, is_admin: bool = False) -> dict:
    """Return analytics for all paths in classes the educator created.
    An admin (super-user) sees every class across all educators."""
    paths_where = "" if is_admin else "WHERE cl.created_by = :eid"
    enr_where = "" if is_admin else "AND cl.created_by = :eid"
    with engine.connect() as c:
        paths = c.execute(text(f"""
            SELECT DISTINCT lp.id AS path_id, lp.title AS path_title
            FROM learning_paths lp
            JOIN classes cl ON cl.learning_path_id = lp.id
            {paths_where}
            ORDER BY lp.id
        """), {"eid": educator_id}).mappings().fetchall()

        result = []
        for path in paths:
            path_id = path["path_id"]

            blocks = c.execute(text("""
                SELECT id, title, sort_order FROM blocks
                WHERE learning_path_id = :pid ORDER BY sort_order
            """), {"pid": path_id}).mappings().fetchall()

            enrollments = c.execute(text(f"""
                SELECT e.id, e.learner_id, u.email AS learner_email
                FROM enrollments e
                JOIN classes cl ON e.class_id = cl.id
                JOIN users u ON e.learner_id = u.id
                WHERE cl.learning_path_id = :pid {enr_where}
            """), {"pid": path_id, "eid": educator_id}).mappings().fetchall()

            enrollment_ids = [e["id"] for e in enrollments]

            profiles: dict = {}
            attempts_map: dict = {}

            if enrollment_ids:
                for r in c.execute(text("""
                    SELECT enrollment_id, block_id, band FROM block_profiles
                    WHERE enrollment_id = ANY(:eids)
                """), {"eids": enrollment_ids}).mappings().fetchall():
                    profiles[(r["enrollment_id"], r["block_id"])] = r["band"]

                for r in c.execute(text("""
                    SELECT enrollment_id, block_id,
                           COUNT(*) AS attempt_count,
                           bool_or(passed) AS ever_passed
                    FROM attempts
                    WHERE enrollment_id = ANY(:eids)
                    GROUP BY enrollment_id, block_id
                """), {"eids": enrollment_ids}).mappings().fetchall():
                    attempts_map[(r["enrollment_id"], r["block_id"])] = {
                        "count": int(r["attempt_count"]),
                        "passed": bool(r["ever_passed"]),
                    }

            block_stats = []
            for block in blocks:
                bid = block["id"]
                bands = {"alta": 0, "regular": 0, "dificuldade": 0, "undiagnosed": 0}
                passed_count = 0
                attention_count = 0
                for e in enrollments:
                    band = profiles.get((e["id"], bid))
                    if band:
                        bands[band] = bands.get(band, 0) + 1
                    else:
                        bands["undiagnosed"] += 1
                    att = attempts_map.get((e["id"], bid), {})
                    if att.get("passed"):
                        passed_count += 1
                    elif att.get("count", 0) > 1:
                        attention_count += 1

                block_stats.append({
                    "block_id": bid,
                    "title": block["title"],
                    "sort_order": block["sort_order"],
                    "bands": bands,
                    "passed": passed_count,
                    "attention_count": attention_count,
                    "learner_count": len(enrollments),
                })

            learner_stats = []
            for e in enrollments:
                eid = e["id"]
                attention = any(
                    attempts_map.get((eid, b["id"]), {}).get("count", 0) > 1
                    and not attempts_map.get((eid, b["id"]), {}).get("passed")
                    for b in blocks
                )
                learner_stats.append({
                    "learner_id": e["learner_id"],
                    "email": e["learner_email"],
                    "status": "attention" if attention else "ok",
                    "blocks_passed": sum(
                        1 for b in blocks if attempts_map.get((eid, b["id"]), {}).get("passed")
                    ),
                    "blocks_total": len(blocks),
                })

            result.append({
                "path_id": path_id,
                "path_title": path["path_title"],
                "learner_count": len(enrollments),
                "blocks": block_stats,
                "learners": learner_stats,
            })

        return {"stats": result}
