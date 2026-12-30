"""Application settings loaded from environment variables."""

from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed runtime configuration sourced from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "BriefReady Intelligence API"
    environment: Literal["development", "staging", "production", "test"] = "development"
    log_level: str = "INFO"
    api_v1_prefix: str = "/api/v1"

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Primary target is PostgreSQL (postgresql+psycopg://...); defaults to local SQLite
    # only when DATABASE_URL is not configured so local dev starts cleanly.
    database_url: str = "sqlite:///./briefready_dev.db"

    # Server-side AI credentials (Phase 3+). Never exposed to frontend responses.
    gemini_api_key: str | None = None
    gemini_model: str = "gemini-4-hydrogen"

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_sqlite(self) -> bool:
        """Return True when running against an SQLite connection URL."""
        return self.database_url.startswith("sqlite")


@lru_cache
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()
