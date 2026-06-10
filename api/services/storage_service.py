"""MinIO object-storage helpers (#22/#9). Wraps boto-style put/get/delete.
All paths use the format: sources/{source_id}/{filename}."""
import io
import os
import uuid

from minio import Minio
from minio.error import S3Error

_BUCKET = "mentoria-assets"


def _client() -> Minio:
    return Minio(
        os.getenv("MINIO_ENDPOINT", "minio:9000"),
        access_key=os.getenv("MINIO_ACCESS_KEY", "minioadmin"),
        secret_key=os.getenv("MINIO_SECRET_KEY", "minioadmin"),
        secure=os.getenv("MINIO_SECURE", "false").lower() == "true",
    )


def upload_source(raw: bytes, filename: str, content_type: str = "application/octet-stream") -> str:
    """Upload raw bytes → MinIO, return the object key."""
    client = _client()
    key = f"sources/{uuid.uuid4().hex}/{filename}"
    client.put_object(
        _BUCKET, key, io.BytesIO(raw), length=len(raw), content_type=content_type
    )
    return key


def upload_image(raw: bytes, content_type: str = "image/png") -> str:
    """Upload an image to MinIO, return the object key."""
    ext = "png" if "png" in content_type else ("jpg" if "jpe" in content_type or "jpg" in content_type else "img")
    key = f"images/{uuid.uuid4().hex}.{ext}"
    _client().put_object(_BUCKET, key, io.BytesIO(raw), length=len(raw), content_type=content_type)
    return key


def _public_client() -> Minio:
    """A client bound to the browser-reachable endpoint (MINIO_PUBLIC_ENDPOINT, default
    localhost:9000). Used ONLY for presigning so the SigV4 host in the signature matches
    the Host the browser sends — rewriting the host afterwards would break the signature."""
    return Minio(
        os.getenv("MINIO_PUBLIC_ENDPOINT", "localhost:9000"),
        access_key=os.getenv("MINIO_ACCESS_KEY", "minioadmin"),
        secret_key=os.getenv("MINIO_SECRET_KEY", "minioadmin"),
        secure=os.getenv("MINIO_PUBLIC_SECURE", "false").lower() == "true",
        region=os.getenv("MINIO_REGION", "us-east-1"),  # explicit -> presign needs no region lookup (no network)
    )


def presigned_url(key: str, expires_seconds: int = 3600) -> str:
    """A time-limited GET URL for a MinIO object (browser-reachable). Signed against the
    public endpoint so the signature is valid when the browser fetches it."""
    from datetime import timedelta
    try:
        return _public_client().presigned_get_object(_BUCKET, key, expires=timedelta(seconds=expires_seconds))
    except S3Error:
        return ""


def delete_object(key: str) -> None:
    try:
        _client().remove_object(_BUCKET, key)
    except S3Error:
        pass
