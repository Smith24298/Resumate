"""Core immutable version snapshot helpers shared across modules.

Other modules (`resumes`, `sharing`, `analysis`) call these helpers inside their
existing transactions (they flush by default and only commit when `commit=True`).

Contract (stable):
- create_version_snapshot(...) -> tuple[ResumeVersion, bool] (created flag)
- maybe_create_autosave_version(...) -> ResumeVersion | None (flush only)
"""

from __future__ import annotations

import copy
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.modules.versions.hashing import snapshot_hash
from app.modules.versions.models import ResumeVersion, VersionSourceType
from app.modules.versions.queries import get_owned_resume

_DEFAULT_SUMMARIES: dict[VersionSourceType, str] = {
    VersionSourceType.MANUAL: "Manual checkpoint",
    VersionSourceType.AUTO: "Automatic checkpoint",
    VersionSourceType.IMPORT: "Imported resume",
    VersionSourceType.TEMPLATE: "Template change",
    VersionSourceType.RESTORE: "Restored from version",
    VersionSourceType.AI: "AI-assisted update",
}


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def _coerce_source_type(source_type: VersionSourceType | str) -> VersionSourceType:
    if isinstance(source_type, VersionSourceType):
        return source_type
    return VersionSourceType(str(source_type))


def resolved_snapshot_title(title: str | None) -> str:
    """Normalize title identically for snapshot rows and live-resume hash checks."""

    return str(title or "").strip()[:255] or "Untitled resume"


def get_latest_version(db: Session, resume_id: UUID) -> ResumeVersion | None:
    statement = select(ResumeVersion).where(ResumeVersion.resume_id == resume_id).order_by(ResumeVersion.version_number.desc()).limit(1)
    return db.scalars(statement).first()


def next_version_number(db: Session, resume_id: UUID) -> int:
    current_max = db.scalar(select(func.max(ResumeVersion.version_number)).where(ResumeVersion.resume_id == resume_id))
    return int(current_max or 0) + 1


def _insert_snapshot_row(
    db: Session,
    resume: Any,
    *,
    version_number: int,
    source_type: VersionSourceType,
    summary: str,
    resolved_title: str,
    resolved_content: dict[str, Any],
    digest: str,
    resolved_user_id: UUID | None,
    restored_from_version_id: UUID | None,
) -> ResumeVersion:
    version = ResumeVersion(
        resume_id=resume.id,
        user_id=resolved_user_id,
        version_number=version_number,
        source_type=source_type,
        change_summary=summary,
        title=resolved_title,
        content=resolved_content,
        content_hash=digest,
        restored_from_version_id=restored_from_version_id,
    )
    db.add(version)
    db.flush()
    return version


def create_version_snapshot(
    db: Session,
    resume: Any,
    *,
    source_type: VersionSourceType | str = VersionSourceType.MANUAL,
    change_summary: str | None = None,
    content: dict[str, Any] | None = None,
    title: str | None = None,
    deduplicate: bool = True,
    commit: bool = False,
    restored_from_version_id: UUID | None = None,
    user_id: UUID | None = None,
) -> tuple[ResumeVersion, bool]:
    """Persist an immutable snapshot row.

    Returns `(version, created)`. When `deduplicate=True` and the latest
    snapshot for this resume has the identical canonical content hash, the
    existing latest version is returned with `created=False` and no row added.
    """

    resolved_source = _coerce_source_type(source_type)
    resolved_title = resolved_snapshot_title(title if title is not None else resume.title)
    resolved_content = copy.deepcopy(content if content is not None else resume.content)
    resolved_user_id = user_id if user_id is not None else resume.user_id
    digest = snapshot_hash(resolved_title, resolved_content)

    latest = get_latest_version(db, resume.id)
    if deduplicate and latest is not None and latest.content_hash == digest:
        return latest, False

    summary = (change_summary if change_summary is not None else _DEFAULT_SUMMARIES[resolved_source]).strip()[:500]

    # Serialize version-number allocation for this resume so concurrent
    # checkpoints never allocate the same version_number (requirement F).
    # ``read committed`` isolation does not expose uncommitted sibling inserts
    # to ``func.max``, so ``max + 1`` alone is not safe under concurrency.
    get_owned_resume(db, resume.id, resume.user_id, for_update=True)

    latest = get_latest_version(db, resume.id)
    if deduplicate and latest is not None and latest.content_hash == digest:
        return latest, False

    version = _insert_snapshot_row(
        db,
        resume,
        version_number=next_version_number(db, resume.id),
        source_type=resolved_source,
        summary=summary,
        resolved_title=resolved_title,
        resolved_content=resolved_content,
        digest=digest,
        resolved_user_id=resolved_user_id,
        restored_from_version_id=restored_from_version_id,
    )
    if commit:
        db.commit()
        db.refresh(version)
    return version, True


def maybe_create_autosave_version(
    db: Session,
    resume: Any,
    *,
    interval_seconds: int | None = None,
) -> ResumeVersion | None:
    """Create an `auto` snapshot when content changed and the interval elapsed.

    Always flushes only; the caller owns the surrounding transaction commit.
    """
    window = settings.AUTO_VERSION_INTERVAL_SECONDS if interval_seconds is None else interval_seconds
    latest = get_latest_version(db, resume.id)
    current_digest = snapshot_hash(resolved_snapshot_title(resume.title), resume.content or {})

    if latest is None:
        version, _ = create_version_snapshot(
            db,
            resume,
            source_type=VersionSourceType.AUTO,
            change_summary="Initial autosave snapshot",
            deduplicate=False,
        )
        return version

    if latest.content_hash == current_digest:
        return None

    # Interval is measured from the latest snapshot regardless of its source:
    # manual/import/restore checkpoints also reset the autosave window.
    age_basis = _as_utc(latest.created_at)
    if datetime.now(UTC) - age_basis < timedelta(seconds=max(0, window)):
        return None

    version, _ = create_version_snapshot(
        db,
        resume,
        source_type=VersionSourceType.AUTO,
        change_summary="Automatic autosave checkpoint",
        deduplicate=True,
    )
    return version
