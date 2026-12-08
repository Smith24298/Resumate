"""Database-backed resume template registry."""

from datetime import datetime
from typing import Any
from uuid import UUID, uuid7

from sqlalchemy import JSON, Boolean, DateTime, String, Text, func, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base

# JSONB on PostgreSQL, plain JSON elsewhere (the E2E server uses SQLite).
JsonColumn = JSON().with_variant(JSONB, "postgresql")


class ResumeTemplate(Base):
    """Template metadata and non-executable presentation configuration."""

    __tablename__ = "resume_templates"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid7)

    name: Mapped[str] = mapped_column(String(100), nullable=False)

    slug: Mapped[str] = mapped_column(
        String(100), unique=True, index=True, nullable=False
    )

    description: Mapped[str] = mapped_column(Text, nullable=False, default="")

    category: Mapped[str] = mapped_column(String(50), nullable=False, default="general")

    preview: Mapped[dict[str, Any]] = mapped_column(
        JsonColumn,
        nullable=False,
        default=dict,
        server_default=text("'{}'"),
    )

    config: Mapped[dict[str, Any]] = mapped_column(
        JsonColumn,
        nullable=False,
        default=dict,
        server_default=text("'{}'"),
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
