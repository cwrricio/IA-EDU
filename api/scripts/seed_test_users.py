"""Idempotent test users for manual QA. Run:
    docker compose exec api python scripts/seed_test_users.py

Creates a learner (estudante@mentoria.edu / estudante123) and enrolls them in the
classes that have content, so the adaptive learner flow can be exercised end-to-end.
Safe to re-run (resets the password, skips existing enrollments)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import text  # noqa: E402

from services.db import engine  # noqa: E402
from services.auth import hash_password  # noqa: E402

STUDENT = ("Estudante", "estudante@mentoria.edu", "estudante123")
ADMIN = ("Admin", "admin@mentoria.edu", "admin123")
ENROLL_CLASSES = (2, 3)  # classes that point at paths with blocks


def _upsert_user(c, username, email, password, role):
    """Idempotent: create the user or reset its password/role. Returns the id."""
    uid = c.execute(text("SELECT id FROM users WHERE email=:e"), {"e": email}).scalar()
    if uid:
        c.execute(text("UPDATE users SET password_hash=:h, role=:r WHERE id=:i"),
                  {"h": hash_password(password), "r": role, "i": uid})
        print(f"{role} exists (id={uid}) — password reset")
        return uid
    uid = c.execute(text(
        "INSERT INTO users (username,email,password_hash,role) "
        "VALUES (:u,:e,:h,:r) RETURNING id"),
        {"u": username, "e": email, "h": hash_password(password), "r": role}).scalar()
    print(f"created {role} id={uid}")
    return uid


def main():
    # Super-user admin: full access to everything (admin@mentoria.edu / admin123)
    with engine.begin() as c:
        _upsert_user(c, ADMIN[0], ADMIN[1], ADMIN[2], "admin")

    with engine.begin() as c:
        uid = c.execute(text("SELECT id FROM users WHERE email=:e"), {"e": STUDENT[1]}).scalar()
        if uid:
            c.execute(text("UPDATE users SET password_hash=:h WHERE id=:i"),
                      {"h": hash_password(STUDENT[2]), "i": uid})
            print(f"learner exists (id={uid}) — password reset")
        else:
            uid = c.execute(text(
                "INSERT INTO users (username,email,password_hash,role) "
                "VALUES (:u,:e,:h,'learner') RETURNING id"),
                {"u": STUDENT[0], "e": STUDENT[1], "h": hash_password(STUDENT[2])}).scalar()
            print(f"created learner id={uid}")

        for cls in ENROLL_CLASSES:
            if not c.execute(text("SELECT 1 FROM classes WHERE id=:c"), {"c": cls}).scalar():
                print(f"  class {cls} not found — skipped")
                continue
            exists = c.execute(text(
                "SELECT id FROM enrollments WHERE class_id=:c AND learner_id=:u"),
                {"c": cls, "u": uid}).scalar()
            if exists:
                print(f"  already enrolled in class {cls} (enrollment {exists})")
            else:
                eid = c.execute(text(
                    "INSERT INTO enrollments (class_id, learner_id) VALUES (:c,:u) RETURNING id"),
                    {"c": cls, "u": uid}).scalar()
                print(f"  enrolled in class {cls} -> enrollment {eid}")

    print(f"\nLogin: {STUDENT[1]} / {STUDENT[2]}")


if __name__ == "__main__":
    main()
