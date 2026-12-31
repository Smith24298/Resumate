"""Ownership-scoped read queries for immutable resume versions."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.resumes.models import Resume
from app.modules.versions.models import ResumeVersion


def get_owned_resume(db: Session, resume_id: UUID, user_id: UUID, *, for_update: bool = False) -> Resume | None:
    """Return the resume only when it belongs to ``user_id``.

    ``for_update`` locks the parent row for the current transaction so concurrent
    mutations and stale-timestamp checks are serialized on one resume.
    """

    statement = select(Resume).where(Resume.id == resume_id, Resume.user_id == user_id)
    if for_update:
        statement = statement.with_for_update()
    return db.scalar(statement)


def get_owned_version(
    db: Session,
    resume_id: UUID,
    version_id: UUID,
    user_id: UUID,
) -> ResumeVersion | None:
    """Return a version only for its own resume and owner (cross-parent = None)."""

    return db.scalar(
        select(ResumeVersion).where(
            ResumeVersion.id == version_id,
            ResumeVersion.resume_id == resume_id,
            ResumeVersion.user_id == user_id,
        )
    )


def list_owned_versions(
    db: Session,
    resume_id: UUID,
    user_id: UUID,
    *,
    source_type: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[ResumeVersion]:
    """List versions for an owned resume ordered by version number descending."""

    statement = select(ResumeVersion).where(
        ResumeVersion.resume_id == resume_id,
        ResumeVersion.user_id == user_id,
    )
    if source_type is not None:
        statement = statement.where(ResumeVersion.source_type == source_type)
    statement = statement.order_by(ResumeVersion.version_number.desc()).limit(limit).offset(offset)
    return list(db.scalars(statement).all())


def get_version_number(db: Session, version_id: UUID, resume_id: UUID, user_id: UUID) -> int | None:
    """Return the version number of a version in this resume, or None."""

    return db.scalar(
        select(ResumeVersion.version_number).where(
            ResumeVersion.id == version_id,
            ResumeVersion.resume_id == resume_id,
            ResumeVersion.user_id == user_id,
        )
    )
