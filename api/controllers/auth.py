from fastapi import APIRouter, HTTPException, Body, Depends
from services.login_service import LoginService
from services.auth import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_current_user,
)

router = APIRouter(prefix="/api", tags=["auth"])


@router.post("/login")
async def login(data: dict = Body(...)):
    """Login with email + password; returns JWT access + refresh tokens (ADR-0013)."""
    email = data.get("email")
    password = data.get("password")
    if not email or not password:
        raise HTTPException(status_code=400, detail="Email and password required")

    result = LoginService.authenticate_user(email, password)
    if not result["success"]:
        return {"success": False, "message": result["message"]}

    user = result["user"]
    return {
        "success": True,
        "user": user,
        "access_token": create_access_token(user),
        "refresh_token": create_refresh_token(user),
        "token_type": "bearer",
    }


@router.post("/refresh")
async def refresh(data: dict = Body(...)):
    """Exchange a refresh token for a new access token."""
    token = data.get("refresh_token")
    if not token:
        raise HTTPException(status_code=400, detail="refresh_token required")
    payload = decode_token(token)
    if payload.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Refresh token necessário")
    user = {"id": int(payload["sub"]), "role": payload["role"], "email": payload["email"]}
    return {"access_token": create_access_token(user), "token_type": "bearer"}


@router.get("/me")
async def me(user: dict = Depends(get_current_user)):
    """The current principal, derived from the access token (not the request body)."""
    return user
