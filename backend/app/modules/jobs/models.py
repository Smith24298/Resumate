"""SQLAlchemy models for job postings, cached analyses, and explainable matches.

All foreign keys are explicit (no ORM relationships) to avoid mapper ordering
issues, and all table/enum names are globally unique across modules.
"""

from __future__ import annotations

from datetime import datetime
from enum import StrEnum
from uuid import UUID, uuid7

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Index, String, Text, UniqueConstraint, false, func
from sqlalchemy import Enum as SqlEnum
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database.base import Base
from app.modules.resumes.models import JsonColumn


class WorkArrangement(StrEnum):
    REMOTE = "remote"
    HYBRID = "hybrid"
    ONSITE = "onsite"
    UNKNOWN = "unknown"


class JobPosting(Base):
    """A job description saved by a user (source URLs are never fetched server-side)."""

    __tablename__ = "job_postings"
    __table_args__ = (Index("ix_job_postings_user_created", "user_id", "created_at"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid7)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    company: Mapped[str] = mapped_column(String(255), nullable=False, default="", server_default="")
    location: Mapped[str] = mapped_column(String(255), nullable=False, default="", server_default="")
    work_arrangement: Mapped[WorkArrangement] = mapped_column(
        SqlEnum(
            WorkArrangement,
            name="jobs_work_arrangement",
            native_enum=False,
            create_constraint=True,
            length=16,
            values_callable=lambda values: [value.value for value in values],
        ),
        nullable=False,
        default=WorkArrangement.UNKNOWN,
        server_default=WorkArrangement.UNKNOWN.value,
    )
    employment_type: Mapped[str] = mapped_column(String(64), nullable=False, default="", server_default="")
    seniority: Mapped[str] = mapped_column(String(64), nullable=False, default="", server_default="")
    source_url: Mapped[str | None] = mapped_column(String(2048), nullable=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    raw_notes: Mapped[str] = mapped_column(Text, nullable=False, default="", server_default="")
    is_archived: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=false())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class JobAnalysis(Base):
    """Cached deterministic/LLM-grounded extraction for a single job posting."""

    __tablename__ = "job_analyses"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid7)
    job_id: Mapped[UUID] = mapped_column(
        ForeignKey("job_postings.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    required_skills: Mapped[list[object]] = mapped_column(JsonColumn, nullable=False, default=list)
    preferred_skills: Mapped[list[object]] = mapped_column(JsonColumn, nullable=False, default=list)
    keywords: Mapped[list[object]] = mapped_column(JsonColumn, nullable=False, default=list)
    responsibilities: Mapped[list[object]] = mapped_column(JsonColumn, nullable=False, default=list)
    qualifications: Mapped[list[object]] = mapped_column(JsonColumn, nullable=False, default=list)
    min_years_experience: Mapped[float | None] = mapped_column(Float, nullable=True)
    education_requirement: Mapped[str] = mapped_column(String(255), nullable=False, default="", server_default="")
    seniority: Mapped[str] = mapped_column(String(64), nullable=False, default="", server_default="")
    work_arrangement: Mapped[str] = mapped_column(String(32), nullable=False, default="unknown", server_default="unknown")
    employment_type: Mapped[str] = mapped_column(String(64), nullable=False, default="", server_default="")
    summary: Mapped[str] = mapped_column(Text, nullable=False, default="", server_default="")
    extraction_method: Mapped[str] = mapped_column(String(32), nullable=False, default="deterministic", server_default="deterministic")
    llm_provider: Mapped[str | None] = mapped_column(String(64), nullable=True)
    warnings: Mapped[list[object]] = mapped_column(JsonColumn, nullable=False, default=list)
    analysis_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class JobMatch(Base):
    """Cached latest explainable alignment between one job and one resume."""

    __tablename__ = "job_matches"
    __table_args__ = (UniqueConstraint("job_id", "resume_id", name="uq_job_matches_job_resume"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid7)
    job_id: Mapped[UUID] = mapped_column(ForeignKey("job_postings.id", ondelete="CASCADE"), nullable=False, index=True)
    resume_id: Mapped[UUID] = mapped_column(ForeignKey("resumes.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    score: Mapped[float] = mapped_column(Float, nullable=False)
    skill_score: Mapped[float] = mapped_column(Float, nullable=False)
    keyword_score: Mapped[float] = mapped_column(Float, nullable=False)
    experience_score: Mapped[float] = mapped_column(Float, nullable=False)
    section_score: Mapped[float] = mapped_column(Float, nullable=False)
    matched_required_skills: Mapped[list[object]] = mapped_column(JsonColumn, nullable=False, default=list)
    missing_required_skills: Mapped[list[object]] = mapped_column(JsonColumn, nullable=False, default=list)
    matched_preferred_skills: Mapped[list[object]] = mapped_column(JsonColumn, nullable=False, default=list)
    missing_preferred_skills: Mapped[list[object]] = mapped_column(JsonColumn, nullable=False, default=list)
    matched_keywords: Mapped[list[object]] = mapped_column(JsonColumn, nullable=False, default=list)
    missing_keywords: Mapped[list[object]] = mapped_column(JsonColumn, nullable=False, default=list)
    evidence: Mapped[list[object]] = mapped_column(JsonColumn, nullable=False, default=list)
    recommendations: Mapped[list[object]] = mapped_column(JsonColumn, nullable=False, default=list)
    score_breakdown: Mapped[list[object]] = mapped_column(JsonColumn, nullable=False, default=list)
    resume_snapshot_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    job_analysis_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
