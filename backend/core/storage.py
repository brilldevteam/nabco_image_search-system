"""Local filesystem storage for product images."""
import asyncio
from io import BytesIO
from pathlib import Path

from core.config import settings


def _safe_file_name(file_name: str) -> str:
    """Discard directory components supplied by a client."""
    return Path(file_name).name


async def initialize_storage() -> None:
    """Create the upload directory when it does not exist."""
    await asyncio.to_thread(
        settings.UPLOAD_DIR.mkdir, parents=True, exist_ok=True
    )


async def save_upload(file_name: str, file_data: BytesIO) -> str:
    """Save an uploaded file and return its browser-accessible URL."""
    safe_name = _safe_file_name(file_name)
    destination = settings.UPLOAD_DIR / safe_name
    file_data.seek(0)
    content = file_data.read()
    await asyncio.to_thread(destination.write_bytes, content)
    return f"{settings.upload_base_url}/{safe_name}"


async def delete_upload(file_name: str) -> bool:
    """Delete an uploaded file if it exists."""
    target = settings.UPLOAD_DIR / _safe_file_name(file_name)
    if target.exists():
        await asyncio.to_thread(target.unlink)
        return True
    return False
