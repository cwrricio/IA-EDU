"""Symmetric encryption for BYO API keys at rest (ADR-0011/0013).
A Fernet key is derived from APP_SECRET_KEY so any string env value works."""
import base64
import hashlib
import os

from cryptography.fernet import Fernet

_secret = os.getenv("APP_SECRET_KEY", "dev-insecure-fernet-key")
_fernet = Fernet(base64.urlsafe_b64encode(hashlib.sha256(_secret.encode()).digest()))


def encrypt(plaintext: str) -> bytes:
    return _fernet.encrypt(plaintext.encode())


def decrypt(ciphertext: bytes) -> str:
    return _fernet.decrypt(bytes(ciphertext)).decode()
