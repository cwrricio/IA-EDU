"""Login against Postgres with argon2 verification (ADR-0012/0013).
Replaces the previous plaintext-comparison-on-database.json implementation."""
from services.db import fetch_one
from services.auth import verify_password


class LoginService:
    @staticmethod
    def authenticate_user(email: str, password: str):
        user = fetch_one(
            "SELECT id, username, email, password_hash, role FROM users WHERE email = :email",
            email=email,
        )
        if not user:
            return {"success": False, "message": "Não há nenhum usuário cadastrado com esse email", "user": None}
        if not verify_password(user["password_hash"], password):
            return {"success": False, "message": "Senha incorreta", "user": None}
        return {
            "success": True,
            "message": "Login successful",
            "user": {"id": user["id"], "username": user["username"], "email": user["email"], "role": user["role"]},
        }
