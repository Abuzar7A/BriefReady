"""FastAPI application entrypoint for BriefReady Intelligence."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_v1_router
from app.core.config import Settings, get_settings
from app.core.errors import register_exception_handlers
from app.db.base import Base
from app.db.session import engine
from app.models import Project  # noqa: F401 — ensure ORM metadata is registered


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize local development SQLite tables automatically when needed."""
    settings = get_settings()
    if settings.is_sqlite and settings.environment == "development":
        Base.metadata.create_all(bind=engine)
    yield


def create_app(settings_override: Settings | None = None) -> FastAPI:
    """Application factory creating a configured FastAPI instance."""
    settings = settings_override or get_settings()

    application = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        description=(
            "Backend API for BriefReady Intelligence — transforming vague ideas, "
            "requirements, and documents into structured software development plans."
        ),
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_exception_handlers(application)
    application.include_router(api_v1_router, prefix=settings.api_v1_prefix)

    @application.get("/", include_in_schema=False)
    def root() -> dict[str, str]:
        return {
            "service": settings.app_name,
            "docs": "/docs",
            "health": f"{settings.api_v1_prefix}/health",
        }

    return application


app = create_app()
