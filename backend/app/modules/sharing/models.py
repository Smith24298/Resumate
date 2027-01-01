"""Database models for share links, reviewer comments, and suggested changes."""

from datetime import datetime
from enum import StrEnum
from uuid import UUID, uuid7

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint, func
from sqlalchemy import Enum as SqlEnum
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database.base import Base
from app.modules.resumes.models import JsonColumn


class ShareRole(StrEnum):
    READER = "reader"
    REVIEWER = "reviewer"


class SuggestionStatus(StrEnum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class ShareLink(Base):
    """Capability share link for a resume (raw token is never persisted)."""

    __tablename__ = "share_links"
    __table_args__ = (
        Index("ix_share_links_resume_created", "resume_id", "created_at"),
        UniqueConstraint("token_hash"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid7)
    resume_id: Mapped[UUID] = mapped_column(ForeignKey("resumes.id", ondelete="CASCADE"), nullable=False, index=True)
    created_by_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    role: Mapped[ShareRole] = mapped_column(
        SqlEnum(
            ShareRole,
            name="sharing_role",
            native_enum=False,
            create_constraint=True,
            length=32,
            values_callable=lambda values: [value.value for value in values],
        ),
        nullable=False,
        default=ShareRole.READER,
        server_default=ShareRole.READER.value,
    )
    label: Mapped[str] = mapped_column(String(120), nullable=False, default="", server_default="")
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_accessed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    access_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    version_id: Mapped[UUID | None] = mapped_column(ForeignKey("resume_versions.id", ondelete="SET NULL"), nullable=True)
    pinned_version_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    pinned_title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    pinned_content: Mapped[dict[str, object] | None] = mapped_column(JsonColumn, nullable=True)
    allow_download_pdf: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class ShareComment(Base):
    """A comment on a share link; owner replies and reviewer threads share `share_id`."""

    __tablename__ = "share_comments"
    __table_args__ = (Index("ix_share_comments_share_created", "share_id", "created_at"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid7)
    share_id: Mapped[UUID] = mapped_column(ForeignKey("share_links.id", ondelete="CASCADE"), nullable=False, index=True)
    resume_id: Mapped[UUID] = mapped_column(ForeignKey("resumes.id", ondelete="CASCADE"), nullable=False, index=True)
    author_user_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    author_name: Mapped[str] = mapped_column(String(120), nullable=False, default="Reviewer", server_default="Reviewer")
    is_owner_author: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    body: Mapped[str] = mapped_column(Text, nullable=False)
    section_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    parent_id: Mapped[UUID | None] = mapped_column(ForeignKey("share_comments.id", ondelete="SET NULL"), nullable=True)
    resolved: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class SuggestedChange(Base):
    """A text replacement suggested by a reviewer, anchored to a resume section."""

    __tablename__ = "share_suggested_changes"
    __table_args__ = (
        Index("ix_share_suggested_changes_share_created", "share_id", "created_at"),
        Index("ix_share_suggested_changes_share_status", "share_id", "status"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid7)
    share_id: Mapped[UUID] = mapped_column(ForeignKey("share_links.id", ondelete="CASCADE"), nullable=False, index=True)
    resume_id: Mapped[UUID] = mapped_column(ForeignKey("resumes.id", ondelete="CASCADE"), nullable=False, index=True)
    author_user_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    author_name: Mapped[str] = mapped_column(String(120), nullable=False, default="Reviewer", server_default="Reviewer")
    section_id: Mapped[str] = mapped_column(String(64), nullable=False)
    original_text: Mapped[str] = mapped_column(Text, nullable=False)
    proposed_text: Mapped[str] = mapped_column(Text, nullable=False)
    rationale: Mapped[str] = mapped_column(Text, nullable=False, default="", server_default="")
    status: Mapped[SuggestionStatus] = mapped_column(
        SqlEnum(
            SuggestionStatus,
            name="sharing_suggestion_status",
            native_enum=False,
            create_constraint=True,
            length=32,
            values_callable=lambda values: [value.value for value in values],
        ),
        nullable=False,
        default=SuggestionStatus.PENDING,
        server_default=SuggestionStatus.PENDING.value,
    )
    review_note: Mapped[str] = mapped_column(String(1000), nullable=False, default="", server_default="")
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    applied_version_id: Mapped[UUID | None] = mapped_column(ForeignKey("resume_versions.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
