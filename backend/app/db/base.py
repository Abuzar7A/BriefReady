"""SQLAlchemy declarative base for all BriefReady ORM models."""

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Shared declarative base class for database models."""

    pass
