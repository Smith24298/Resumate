"""Immutable full-document resume version snapshots."""

from datetime import datetime
from enum import StrEnum
from uuid import UUID, uuid7

from sqlalchemy import DateTime, ForeignKey, Index, Integer, String, UniqueConstraint, func
from sqlalchemy import Enum as SqlEnum
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database.base import Base
from app.modules.resumes.models import JsonColumn


class VersionSourceType(StrEnum):
    MANUAL = "manual"
    AUTO = "auto"
    IMPORT = "import"
    TEMPLATE = "template"
    RESTORE = "restore"
    AI = "ai"


class ResumeVersion(Base):
    """An append-only snapshot of resume title + canonical content.

    Rows are never updated or deleted by version routes (resume deletion
    cascades cleanup). Restoring a version inserts a NEW row with
    `source_type='restore'` and links `restored_from_version_id`.
    """

    __tablename__ = "resume_versions"
    __table_args__ = (
        UniqueConstraint("resume_id", "version_number", name="uq_resume_versions_resume_number"),
        Index("ix_resume_versions_resume_created", "resume_id", "created_at"),
        Index("ix_resume_versions_resume_hash", "resume_id", "content_hash"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid7)
    resume_id: Mapped[UUID] = mapped_column(ForeignKey("resumes.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    source_type: Mapped[VersionSourceType] = mapped_column(
        SqlEnum(
            VersionSourceType,
            name="version_source_type",
            native_enum=False,
            create_constraint=True,
            length=16,
            values_callable=lambda values: [value.value for value in values],
        ),
        nullable=False,
        default=VersionSourceType.MANUAL,
        server_default=VersionSourceType.MANUAL.value,
    )
    change_summary: Mapped[str] = mapped_column(String(500), nullable=False, default="", server_default="")
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    content: Mapped[dict[str, object]] = mapped_column(JsonColumn, nullable=False)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    restored_from_version_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("resume_versions.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False, index=True)
