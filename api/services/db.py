"""Postgres access layer (ADR-0012). Thin SQLAlchemy-Core helpers; the app moves
off database.json onto this. DATABASE_URL uses the psycopg3 dialect."""
import os

from sqlalchemy import create_engine, text

DATABASE_URL = os.getenv(
    "DATABASE_URL", "postgresql+psycopg://mentoria:mentoria@localhost:5433/mentoria"
)

engine = create_engine(DATABASE_URL, pool_pre_ping=True, future=True)


def fetch_one(sql: str, **params):
    with engine.connect() as conn:
        row = conn.execute(text(sql), params).mappings().first()
        return dict(row) if row else None


def fetch_all(sql: str, **params):
    with engine.connect() as conn:
        return [dict(r) for r in conn.execute(text(sql), params).mappings().all()]


def execute(sql: str, **params):
    """INSERT/UPDATE/DELETE in a transaction; returns first row of RETURNING if any."""
    with engine.begin() as conn:
        result = conn.execute(text(sql), params)
        if result.returns_rows:
            row = result.mappings().first()
            return dict(row) if row else None
        return None
