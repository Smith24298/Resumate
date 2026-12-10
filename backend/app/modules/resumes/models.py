from datetime import datetime
from enum import StrEnum
from uuid import UUID, uuid7

from sqlalchemy import JSON, DateTime, ForeignKey, String, func, text
from sqlalchemy import Enum as SqlEnum
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base

# JSONB on PostgreSQL, plain JSON elsewhere (tests use SQLite).
JsonColumn = JSON().with_variant(JSONB, "postgresql")


class Resume(Base):
    __tablename__ = "resumes"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid7)
    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    content: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class ResumeImportStatus(StrEnum):
    REVIEW_PENDING = "review_pending"
    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"
    FAILED = "failed"


class ResumeImport(Base):
    """A parser extraction awaiting user review/confirmation.

    Stores raw parser output for traceability (never exposed publicly) and a
    provider-independent extraction-review payload that the frontend can edit.
    """

    __tablename__ = "resume_imports"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid7)
    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    parser: Mapped[str] = mapped_column(String(50), nullable=False, default="affinda")
    parser_version: Mapped[str | None] = mapped_column(String(100), nullable=True)
    status: Mapped[ResumeImportStatus] = mapped_column(
        SqlEnum(
            ResumeImportStatus,
            name="resume_import_status",
            native_enum=False,
            create_constraint=True,
            length=32,
            values_callable=lambda values: [value.value for value in values],
        ),
        nullable=False,
        default=ResumeImportStatus.REVIEW_PENDING,
        server_default=ResumeImportStatus.REVIEW_PENDING.value,
        index=True,
    )
    raw_parser_response: Mapped[dict[str, object]] = mapped_column(
        JsonColumn,
        nullable=False,
        default=dict,
        server_default=text("'{}'"),
    )
    extraction_review: Mapped[dict[str, object]] = mapped_column(
        JsonColumn,
        nullable=False,
        default=dict,
        server_default=text("'{}'"),
    )
    warnings: Mapped[list[object]] = mapped_column(
        JsonColumn,
        nullable=False,
        default=list,
        server_default=text("'[]'"),
    )
    resume_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("resumes.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    error_message: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
    confirmed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
