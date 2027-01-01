
"""Business logic for Module 1: Project creation, retrieval, updates, and deletion."""

from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.errors import DomainValidationError, ProjectNotFoundError
from app.models.project import Project, utc_now
from app.schemas.project import ProjectCreate, ProjectStatus, ProjectUpdate


def create_project(db: Session, payload: ProjectCreate) -> Project:
    """Persist a new project intake record in the database."""
    project = Project(
        title=payload.title,
        client_name=payload.client_name,
        raw_idea=payload.raw_idea,
        problem_statement=payload.problem_statement,
        target_users=payload.target_users,
        objectives=payload.objectives,
        constraints=payload.constraints,
        analysis_data=payload.analysis_data,
        budget_min=payload.budget_min,
        budget_max=payload.budget_max,
        currency=payload.currency,
        target_timeline_weeks=payload.target_timeline_weeks,
        category_hint=payload.category_hint,
        status=payload.status,
        current_stage="intake",
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


def list_projects(
    db: Session,
    *,
    search: str | None = None,
    status: ProjectStatus | None = None,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[Project], int]:
    """List saved projects ordered by most recently updated."""
    filters = []
    if status:
        filters.append(Project.status == status)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        filters.append(
            or_(
                Project.title.ilike(pattern),
                Project.client_name.ilike(pattern),
                Project.raw_idea.ilike(pattern),
            )
        )

    count_stmt = select(func.count()).select_from(Project)
    list_stmt = select(Project)
    if filters:
        count_stmt = count_stmt.where(*filters)
        list_stmt = list_stmt.where(*filters)

    total = int(db.scalar(count_stmt) or 0)
    items = list(
        db.scalars(
            list_stmt.order_by(Project.updated_at.desc(), Project.created_at.desc())
            .limit(limit)
            .offset(offset)
        ).all()
    )
    return items, total


def get_project(db: Session, project_id: UUID) -> Project:
    """Fetch a single project by UUID or raise ProjectNotFoundError."""
    project = db.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)
    return project


def update_project(db: Session, project_id: UUID, payload: ProjectUpdate) -> Project:
    """Apply partial updates to an existing project and validate merged constraints."""
    project = get_project(db, project_id)
    updates = payload.model_dump(exclude_unset=True)

    merged_min = updates.get("budget_min", project.budget_min)
    merged_max = updates.get("budget_max", project.budget_max)
    if merged_min is not None and merged_max is not None and merged_max < merged_min:
        raise DomainValidationError(
            "Maximum budget cannot be lower than minimum budget.",
            details=[
                {
                    "field": "budget_max",
                    "message": "budget_max must be greater than or equal to budget_min.",
                    "type": "value_error",
                }
            ],
        )

    for field, value in updates.items():
        setattr(project, field, value)

    if updates:
        project.updated_at = utc_now()

    db.add(project)
    db.commit()
    db.refresh(project)
    return project


def delete_project(db: Session, project_id: UUID) -> None:
    """Delete a project permanently or raise ProjectNotFoundError."""
    project = get_project(db, project_id)
    db.delete(project)
    db.commit()
