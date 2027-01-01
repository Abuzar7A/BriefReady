
"""Pydantic v2 schemas and deterministic validation for Module 1 projects."""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    computed_field,
    field_validator,
    model_validator,
)

ProjectStatus = Literal["draft", "intake_complete", "archived"]
ProjectStage = Literal[
    "intake",
    "documents",
    "extraction",
    "clarification",
    "scope",
    "estimation",
    "brief",
]
ProjectCategoryHint = Literal["academic", "startup", "small_business", "enterprise"]
CurrencyCode = Literal["USD", "EUR", "GBP", "INR", "CAD", "AUD"]

MAX_RAW_IDEA_LENGTH = 100_000


def _clean_optional_text(value: str | None) -> str | None:
    """Trim whitespace and convert blank strings to None."""
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned if cleaned else None


def _clean_string_list(items: list[str] | None) -> list[str] | None:
    """Trim string items, drop blanks, and preserve order without duplicates."""
    if items is None:
        return None

    seen: set[str] = set()
    cleaned: list[str] = []

    for item in items:
        trimmed = item.strip()
        if not trimmed or trimmed in seen:
            continue
        if len(trimmed) > 300:
            raise ValueError("Each item must be 300 characters or fewer.")
        seen.add(trimmed)
        cleaned.append(trimmed)

    if len(cleaned) > 25:
        raise ValueError("A maximum of 25 items is allowed.")

    return cleaned


def calculate_intake_completeness(
    *,
    title: str,
    raw_idea: str,
    problem_statement: str | None,
    target_users: str | None,
    objectives: list[str],
    constraints: list[str],
    budget_min: int | None,
    budget_max: int | None,
    target_timeline_weeks: int | None,
) -> int:
    """Deterministically score intake readiness from 0 to 100."""
    score = 0

    if len(title.strip()) >= 3:
        score += 15

    idea_len = len(raw_idea.strip())
    if idea_len >= 120:
        score += 25
    elif idea_len >= 40:
        score += 18
    elif idea_len >= 10:
        score += 10

    if problem_statement and len(problem_statement.strip()) >= 10:
        score += 15
    if target_users and len(target_users.strip()) >= 5:
        score += 15
    if len(objectives) >= 1:
        score += 10
    if len(constraints) >= 1:
        score += 10
    if budget_min is not None or budget_max is not None:
        score += 5
    if target_timeline_weeks is not None:
        score += 5

    return min(score, 100)


class ProjectCreate(BaseModel):
    """Input payload for creating a new project."""

    title: str = Field(..., min_length=3, max_length=200)
    client_name: str | None = Field(default=None, max_length=160)
    raw_idea: str = Field(
        ..., min_length=10, max_length=MAX_RAW_IDEA_LENGTH
    )
    problem_statement: str | None = Field(default=None, max_length=5000)
    target_users: str | None = Field(default=None, max_length=2000)
    objectives: list[str] = Field(default_factory=list)
    constraints: list[str] = Field(default_factory=list)
    analysis_data: dict[str, Any] | None = None
    budget_min: int | None = Field(default=None, ge=0, le=100_000_000)
    budget_max: int | None = Field(default=None, ge=0, le=100_000_000)
    currency: CurrencyCode = "USD"
    target_timeline_weeks: int | None = Field(default=None, ge=1, le=520)
    category_hint: ProjectCategoryHint | None = None
    status: ProjectStatus = "draft"

    @field_validator("title", "raw_idea", mode="before")
    @classmethod
    def _strip_required(cls, value: str) -> str:
        if isinstance(value, str):
            return value.strip()
        return value

    @field_validator("client_name", "problem_statement", "target_users", mode="before")
    @classmethod
    def _normalize_optional(cls, value: str | None) -> str | None:
        return _clean_optional_text(value)

    @field_validator("objectives", "constraints", mode="before")
    @classmethod
    def _normalize_lists(cls, value: list[str] | None) -> list[str]:
        return _clean_string_list(value) or []

    @model_validator(mode="after")
    def _validate_budget_range(self) -> "ProjectCreate":
        if (
            self.budget_min is not None
            and self.budget_max is not None
            and self.budget_max < self.budget_min
        ):
            raise ValueError("budget_max must be greater than or equal to budget_min.")
        return self


class ProjectUpdate(BaseModel):
    """Partial update payload for saving or refining project intake details."""

    title: str | None = Field(default=None, min_length=3, max_length=200)
    client_name: str | None = Field(default=None, max_length=160)
    raw_idea: str | None = Field(
        default=None, min_length=10, max_length=MAX_RAW_IDEA_LENGTH
    )
    problem_statement: str | None = Field(default=None, max_length=5000)
    target_users: str | None = Field(default=None, max_length=2000)
    objectives: list[str] | None = None
    constraints: list[str] | None = None
    analysis_data: dict[str, Any] | None = None
    budget_min: int | None = Field(default=None, ge=0, le=100_000_000)
    budget_max: int | None = Field(default=None, ge=0, le=100_000_000)
    currency: CurrencyCode | None = None
    target_timeline_weeks: int | None = Field(default=None, ge=1, le=520)
    category_hint: ProjectCategoryHint | None = None
    status: ProjectStatus | None = None
    current_stage: ProjectStage | None = None

    @field_validator("title", "raw_idea", mode="before")
    @classmethod
    def _validate_required_update_fields(cls, value: str | None) -> str:
        """Reject explicit nulls for required database fields."""
        if value is None:
            raise ValueError("This field cannot be null.")

        return value.strip()

    @field_validator("client_name", "problem_statement", "target_users", mode="before")
    @classmethod
    def _normalize_optional(cls, value: str | None) -> str | None:
        return _clean_optional_text(value)

    @field_validator("objectives", "constraints", mode="before")
    @classmethod
    def _normalize_lists(cls, value: list[str] | None) -> list[str] | None:
        return _clean_string_list(value)

    @model_validator(mode="after")
    def _validate_budget_range(self) -> "ProjectUpdate":
        if (
            self.budget_min is not None
            and self.budget_max is not None
            and self.budget_max < self.budget_min
        ):
            raise ValueError("budget_max must be greater than or equal to budget_min.")
        return self


class ProjectRead(BaseModel):
    """Serialized project intake record returned by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    client_name: str | None
    raw_idea: str
    problem_statement: str | None
    target_users: str | None
    objectives: list[str]
    constraints: list[str]
    analysis_data: dict[str, Any] | None
    budget_min: int | None
    budget_max: int | None
    currency: str
    target_timeline_weeks: int | None
    category_hint: str | None
    status: str
    current_stage: str
    created_at: datetime
    updated_at: datetime

    @computed_field
    @property
    def intake_completeness(self) -> int:
        """Deterministically score intake completeness from 0 to 100."""
        return calculate_intake_completeness(
            title=self.title,
            raw_idea=self.raw_idea,
            problem_statement=self.problem_statement,
            target_users=self.target_users,
            objectives=self.objectives,
            constraints=self.constraints,
            budget_min=self.budget_min,
            budget_max=self.budget_max,
            target_timeline_weeks=self.target_timeline_weeks,
        )


class ProjectListResponse(BaseModel):
    """Paginated list of projects."""

    items: list[ProjectRead]
    total: int
    limit: int
    offset: int
