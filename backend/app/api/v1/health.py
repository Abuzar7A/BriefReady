"""Health check endpoint verifying API and database readiness."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.session import check_db_connection, get_db
from app.schemas.health import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse, summary="Check API and database health")
def health_check(
    response: Response,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> HealthResponse:
    """Verify application and database connectivity."""
    connected, dialect = check_db_connection(db)
    if not connected:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return HealthResponse(
        status="ok" if connected else "degraded",
        app_name=settings.app_name,
        environment=settings.environment,
        database="connected" if connected else "disconnected",
        database_dialect=dialect,
        timestamp=datetime.now(timezone.utc),
    )
