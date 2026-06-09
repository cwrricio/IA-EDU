"""Educator BYO API keys (ADR-0011, amended: only Educators hold keys).
Stored encrypted in user_api_keys; image-generation policy in user_image_prefs."""
from services.db import fetch_one, execute
from services.crypto import encrypt, decrypt


def set_key(user_id: int, provider: str, model: str, plaintext_key: str):
    execute(
        """INSERT INTO user_api_keys (user_id, provider, model, encrypted_key, is_active)
           VALUES (:u, :p, :m, :k, true)
           ON CONFLICT (user_id, provider)
           DO UPDATE SET model = :m, encrypted_key = :k, is_active = true""",
        u=user_id, p=provider, m=model, k=encrypt(plaintext_key),
    )


def get_active_key(user_id: int):
    """Returns {provider, model, api_key} (decrypted) or None."""
    row = fetch_one(
        "SELECT provider, model, encrypted_key FROM user_api_keys WHERE user_id = :u AND is_active = true LIMIT 1",
        u=user_id,
    )
    if not row:
        return None
    return {"provider": row["provider"], "model": row["model"], "api_key": decrypt(row["encrypted_key"])}


def get_key_meta(user_id: int):
    """Display-safe metadata — provider/model + masked key, never the secret."""
    cred = get_active_key(user_id)
    if not cred:
        return {"configured": False}
    key = cred["api_key"]
    masked = (key[:3] + "…" + key[-3:]) if len(key) > 8 else "•••"
    return {"configured": True, "provider": cred["provider"], "model": cred["model"], "key_masked": masked}


def set_image_prefs(user_id: int, generate_images: bool):
    execute(
        """INSERT INTO user_image_prefs (user_id, generate_images) VALUES (:u, :g)
           ON CONFLICT (user_id) DO UPDATE SET generate_images = :g""",
        u=user_id, g=generate_images,
    )


def get_image_prefs(user_id: int) -> bool:
    row = fetch_one("SELECT generate_images FROM user_image_prefs WHERE user_id = :u", u=user_id)
    return bool(row["generate_images"]) if row else False
