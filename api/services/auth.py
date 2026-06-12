"""Auth utilities (ADR-0013): argon2 password verification, JWT issue/decode, and
FastAPI dependencies that derive identity from the token (never the request body).
"""
import os
from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, InvalidHashError
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

JWT_SECRET = os.getenv("JWT_SECRET", "dev-insecure-change-me")
JWT_ALGO = "HS256"
ACCESS_TTL = timedelta(hours=8)
REFRESH_TTL = timedelta(days=7)

_ph = PasswordHasher()
_bearer = HTTPBearer(auto_error=False)


def hash_password(plain: str) -> str:
    return _ph.hash(plain)


def verify_password(password_hash: str, plain: str) -> bool:
    try:
        _ph.verify(password_hash, plain)
        return True
    except (VerifyMismatchError, InvalidHashError, Exception):
        return False


def _make_token(user: dict, ttl: timedelta, kind: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user["id"]),
        "role": user["role"],
        "email": user["email"],
        "type": kind,
        "iat": now,
        "exp": now + ttl,
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)


def create_access_token(user: dict) -> str:
    return _make_token(user, ACCESS_TTL, "access")


def create_refresh_token(user: dict) -> str:
    return _make_token(user, REFRESH_TTL, "refresh")


def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
    except jwt.PyJWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido ou expirado")


def get_current_user(creds: HTTPAuthorizationCredentials = Depends(_bearer)) -> dict:
    """The authenticated principal, read from the JWT. Use as a dependency; the
    identity NEVER comes from a request-body user_id (ADR-0013)."""
    if creds is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Autenticação necessária")
    payload = decode_token(creds.credentials)
    if payload.get("type") != "access":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token de acesso necessário")
    return {"id": int(payload["sub"]), "role": payload["role"], "email": payload["email"]}


def require_role(*roles: str):
    """Dependency factory enforcing the caller's role server-side (ADR-0013).

    `admin` is a super-user: it passes every role gate (admin "faz tudo que o
    sistema faz"). Educators/learners are still restricted to their own gates."""
    def _checker(user: dict = Depends(get_current_user)) -> dict:
        if user["role"] != "admin" and user["role"] not in roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Permissão insuficiente")
        return user
    return _checker
