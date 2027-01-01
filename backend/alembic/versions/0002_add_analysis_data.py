
"""Add structured AI analysis data to projects."""

from typing import Sequence

from alembic import op
import sqlalchemy as sa


revision: str = "0002_add_analysis_data"
down_revision: str | Sequence[str] | None = "0001_create_projects"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add nullable JSON analysis storage to projects."""
    op.add_column(
        "projects",
        sa.Column("analysis_data", sa.JSON(), nullable=True),
    )


def downgrade() -> None:
    """Remove structured AI analysis storage."""
    op.drop_column("projects", "analysis_data")
