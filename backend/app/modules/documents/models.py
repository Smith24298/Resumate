"""Persistence models for the Document Studio (career documents and revisions)."""

from datetime import datetime
from enum import StrEnum
from uuid import UUID, uuid7

import sqlalchemy as sa
from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint, func, text
from sqlalchemy import Enum as SqlEnum
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database.base import Base
from app.modules.resumes.models import JsonColumn


class DocumentKind(StrEnum):
    COVER_LETTER = "cover_letter"
    THANK_YOU_NOTE = "thank_you_note"
    FOLLOW_UP_EMAIL = "follow_up_email"
    LINKEDIN_ABOUT = "linkedin_about"
    LINKEDIN_HEADLINE = "linkedin_headline"
    NETWORKING_MESSAGE = "networking_message"


class CareerDocument(Base):
    """An editable, versioned career document grounded in a user's resume."""

    __tablename__ = "career_documents"
    __table_args__ = (Index("ix_career_documents_user_updated", "user_id", "updated_at"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid7)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    kind: Mapped[DocumentKind] = mapped_column(
        SqlEnum(
            DocumentKind,
            name="documents_kind",
            native_enum=False,
            create_constraint=True,
            length=32,
            values_callable=lambda values: [value.value for value in values],
        ),
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    company: Mapped[str] = mapped_column(String(255), nullable=False, default="", server_default="")
    recipient_name: Mapped[str] = mapped_column(String(255), nullable=False, default="", server_default="")
    role_title: Mapped[str] = mapped_column(String(255), nullable=False, default="", server_default="")
    job_description: Mapped[str] = mapped_column(Text, nullable=False, default="", server_default="")
    job_id: Mapped[UUID | None] = mapped_column(nullable=True, index=True)
    source_resume_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("resumes.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    tone: Mapped[str] = mapped_column(String(32), nullable=False, default="professional", server_default="professional")
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="draft", server_default="draft")
    custom_instructions: Mapped[str] = mapped_column(Text, nullable=False, default="", server_default="")
    evidence_sources: Mapped[list[object]] = mapped_column(
        JsonColumn,
        nullable=False,
        default=list,
        server_default=text("'[]'"),
    )
    warnings: Mapped[list[object]] = mapped_column(
        JsonColumn,
        nullable=False,
        default=list,
        server_default=text("'[]'"),
    )
    provider: Mapped[str] = mapped_column(String(64), nullable=False, default="deterministic", server_default="deterministic")
    used_fallback: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=sa.false())
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1, server_default="1")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class CareerDocumentRevision(Base):
    """Append-only snapshot of a document title and plain-text body."""

    __tablename__ = "career_document_revisions"
    __table_args__ = (UniqueConstraint("document_id", "version", name="uq_document_revision_version"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid7)
    document_id: Mapped[UUID] = mapped_column(
        ForeignKey("career_documents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    change_note: Mapped[str] = mapped_column(String(500), nullable=False, default="", server_default="")
    provider: Mapped[str] = mapped_column(String(64), nullable=False, default="deterministic", server_default="deterministic")
    warnings: Mapped[list[object]] = mapped_column(
        JsonColumn,
        nullable=False,
        default=list,
        server_default=text("'[]'"),
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
