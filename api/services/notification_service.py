"""In-app notifications (the bell). Emitted on key events; read state toggled in place."""
from sqlalchemy import text

from services.db import engine


def notify(user_id: int, kind: str, title: str, body: str = None, link: str = None) -> int:
    with engine.begin() as c:
        return c.execute(text(
            "INSERT INTO notifications (user_id, kind, title, body, link) "
            "VALUES (:u,:k,:t,:b,:l) RETURNING id"),
            {"u": user_id, "k": kind, "t": title, "b": body, "l": link}).scalar()


def list_for_user(user_id: int, limit: int = 30) -> dict:
    with engine.connect() as c:
        rows = c.execute(text(
            "SELECT id, kind, title, body, link, read, created_at FROM notifications "
            "WHERE user_id=:u ORDER BY created_at DESC LIMIT :n"),
            {"u": user_id, "n": limit}).mappings().all()
        unread = c.execute(text(
            "SELECT count(*) FROM notifications WHERE user_id=:u AND read=false"),
            {"u": user_id}).scalar()
    return {"unread": unread, "items": [dict(r) for r in rows]}


def mark_read(user_id: int, notif_id: int = None) -> int:
    """Mark one (notif_id) or all of the user's notifications as read. Scoped to the user."""
    with engine.begin() as c:
        if notif_id:
            r = c.execute(text("UPDATE notifications SET read=true WHERE id=:n AND user_id=:u"),
                          {"n": notif_id, "u": user_id})
        else:
            r = c.execute(text("UPDATE notifications SET read=true WHERE user_id=:u AND read=false"),
                          {"u": user_id})
        return r.rowcount
