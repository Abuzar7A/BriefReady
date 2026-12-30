"""FastAPI router for Module 1: Project creation and intake input."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.project import (
    ProjectCreate,
    ProjectListResponse,
    ProjectRead,
    ProjectStatus,
    ProjectUpdate,
)
from app.services import project_service

router = APIRouter(prefix="/projects", tags=["projects"])


@router.post(
    "",
    response_model=ProjectRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new project intake",
)
def create_project(
    payload: ProjectCreate,
    db: Session = Depends(get_db),
) -> ProjectRead:
    """Create and persist a new software project intake record."""
    project = project_service.create_project(db, payload)
    return ProjectRead.model_validate(project)


@router.get(
    "",
    response_model=ProjectListResponse,
    summary="List saved projects",
)
def list_projects(
    search: str | None = Query(default=None, max_length=200),
    project_status: ProjectStatus | None = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> ProjectListResponse:
    """List projects filtered by optional search query and status."""
    items, total = project_service.list_projects(
        db,
        search=search,
        status=project_status,
        limit=limit,
        offset=offset,
    )
    return ProjectListResponse(
        items=[ProjectRead.model_validate(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/{project_id}",
    response_model=ProjectRead,
    summary="Get project by ID",
)
def get_project(
    project_id: UUID,
    db: Session = Depends(get_db),
) -> ProjectRead:
    """Retrieve a single project intake record."""
    project = project_service.get_project(db, project_id)
    return ProjectRead.model_validate(project)


@router.patch(
    "/{project_id}",
    response_model=ProjectRead,
    summary="Update project intake details",
)
def update_project(
    project_id: UUID,
    payload: ProjectUpdate,
    db: Session = Depends(get_db),
) -> ProjectRead:
    """Update project fields and save progress to the database."""
    project = project_service.update_project(db, project_id, payload)
    return ProjectRead.model_validate(project)


@router.delete(
    "/{project_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a project",
)
def delete_project(
    project_id: UUID,
    db: Session = Depends(get_db),
) -> Response:
    """Delete a project record."""
    project_service.delete_project(db, project_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
