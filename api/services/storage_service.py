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


def delete_object(key: str) -> None:
    try:
        _client().remove_object(_BUCKET, key)
    except S3Error:
        pass
