"""Typed application configuration loaded from environment variables."""
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    """Runtime settings for the native PostgreSQL application."""

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    DATABASE_URL: str = (
        "postgresql://postgres:postgres@localhost:5432/nabco"
    )
    UPLOAD_DIR: Path = BACKEND_DIR / "uploads"
    UPLOAD_BASE_URL: str = "http://localhost:8000/uploads"
    SESSION_COOKIE_NAME: str = "nabco_session"
    SESSION_LIFETIME_HOURS: int = 12
    SESSION_COOKIE_SECURE: bool = False

    API_TITLE: str = "NABCO Image Search API"
    API_VERSION: str = "2.0.0"
    NABCO_DEBUG: bool = False
    ALLOWED_ORIGINS: str = (
        "http://localhost:3000,http://127.0.0.1:3000"
    )

    @property
    def allowed_origins(self) -> list[str]:
        """Return normalized CORS origins."""
        return [
            origin.strip()
            for origin in self.ALLOWED_ORIGINS.split(",")
            if origin.strip()
        ]

    @property
    def upload_base_url(self) -> str:
        """Return the public upload URL without a trailing slash."""
        return self.UPLOAD_BASE_URL.rstrip("/")


settings = Settings()
