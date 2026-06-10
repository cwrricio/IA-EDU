"""User profile: read full profile, edit name/bio, set avatar (MinIO). Identity always
comes from the JWT — a user only ever edits their own profile."""
from sqlalchemy import text

from services.db import engine
from services import storage_service


def get_profile(user_id: int) -> dict | None:
    with engine.connect() as c:
        row = c.execute(text(
            "SELECT id, username, email, role, bio, avatar_key, created_at FROM users WHERE id=:i"),
            {"i": user_id}).mappings().first()
        if not row:
            return None
        d = dict(row)
        d["avatar_url"] = storage_service.presigned_url(d.pop("avatar_key")) if d.get("avatar_key") else None
        return d


def update_profile(user_id: int, username: str = None, bio: str = None) -> dict:
    sets, params = [], {"i": user_id}
    if username is not None and username.strip():
        sets.append("username=:u"); params["u"] = username.strip()
    if bio is not None:
        sets.append("bio=:b"); params["b"] = bio
    if sets:
        with engine.begin() as c:
            c.execute(text(f"UPDATE users SET {', '.join(sets)} WHERE id=:i"), params)
    return get_profile(user_id)


def set_avatar(user_id: int, raw: bytes, content_type: str = "image/png") -> dict:
    key = storage_service.upload_image(raw, content_type)
    with engine.begin() as c:
        c.execute(text("UPDATE users SET avatar_key=:k WHERE id=:i"), {"k": key, "i": user_id})
    return {"avatar_url": storage_service.presigned_url(key)}
