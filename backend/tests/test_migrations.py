"""Tests verifying Alembic migrations apply cleanly to a fresh database."""

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect

from app.db.session import build_engine


def test_alembic_upgrade_and_downgrade(tmp_path: Path, monkeypatch) -> None:
    """Running upgrade head creates projects table and downgrade base removes it."""
    db_path = tmp_path / "migration_test.db"
    db_url = f"sqlite:///{db_path}"
    monkeypatch.setenv("DATABASE_URL", db_url)

    # Clear cached settings so Alembic env picks up the test DATABASE_URL
    from app.core.config import get_settings

    get_settings.cache_clear()
    try:
        alembic_cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
        command.upgrade(alembic_cfg, "head")

        engine = build_engine(db_url)
        inspector = inspect(engine)
        assert "projects" in inspector.get_table_names()
        columns = {col["name"] for col in inspector.get_columns("projects")}
        assert {"id", "title", "raw_idea", "objectives", "constraints", "budget_min", "budget_max"} <= columns
        engine.dispose()

        command.downgrade(alembic_cfg, "base")

        engine_after = build_engine(db_url)
        inspector_after = inspect(engine_after)
        assert "projects" not in inspector_after.get_table_names()
        engine_after.dispose()
    finally:
        get_settings.cache_clear()
