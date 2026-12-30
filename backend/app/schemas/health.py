"""Health check response schema."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Typed health status returned by /api/v1/health."""

    status: Literal["ok", "degraded"]
    app_name: str
    environment: str
    database: Literal["connected", "disconnected"]
    database_dialect: str
    timestamp: datetime
