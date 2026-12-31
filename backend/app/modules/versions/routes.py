"""Immutable resume version control HTTP routes.

All routes are scoped to the authenticated owner's resume; a missing resume or a
version belonging to another resume/user is reported as 404. Snapshot rows are
append-only: restoring creates a new ``restore`` version and never mutates an
older snapshot.
"""

from __future__ import annotations

import copy
from datetime import UTC, datetime, timedelta
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status

from app.core.redis.rate_limit import enforce_rate_limit
from app.modules.auth.dependencies import require_same_origin
from app.modules.resumes.dependencies import CurrentUser, DatabaseSession
from app.modules.resumes.schemas import ResumeResponse, validate_canonical_content
from app.modules.versions.diff import compare_documents
from app.modules.versions.hashing import snapshot_hash
from app.modules.versions.models import ResumeVersion, VersionSourceType
from app.modules.versions.queries import (
    get_owned_resume,
    get_owned_version,
    get_version_number,
    list_owned_versions,
)
from app.modules.versions.schemas import (
    CompareVersionsRequest,
    CreateVersionRequest,
    RestoreVersionRequest,
    VersionCompareResponse,
    VersionDetail,
    VersionRef,
    VersionRestoreResponse,
    VersionSummary,
)
from app.modules.versions.services import create_version_snapshot, resolved_snapshot_title
from app.modules.versions.snapshot_info import version_detail_dict, version_summary_dict

router = APIRouter()

_SOURCE_TYPES = Literal["manual", "auto", "import", "template", "restore", "ai"]
_STALE_RESTORE_DETAIL = "Resume was updated more recently. Refresh and review before restoring."


def _not_found(what: str = "Resource") -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"{what} not found.")


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def _current_hash(resume) -> str:
    return snapshot_hash(resolved_snapshot_title(resume.title), resume.content or {})


def _detail(db, version: ResumeVersion, current_resume_hash: str, *, created: bool = True) -> VersionDetail:
    restored_number = None
    if version.restored_from_version_id is not None:
        restored_number = get_version_number(db, version.restored_from_version_id, version.resume_id, version.user_id)
    return VersionDetail.model_validate(
        version_detail_dict(
            version,
            current_resume_hash=current_resume_hash,
            restored_from_version_number=restored_number,
            created=created,
        )
    )


def _comparison_response(
    db,
    resume,
    base: ResumeVersion,
    target_version: ResumeVersion | None,
    *,
    include_unchanged: bool,
) -> VersionCompareResponse:
    if target_version is None:
        target = {
            "id": None,
            "version_number": None,
            "title": resume.title,
            "created_at": resume.updated_at,
            "is_live": True,
        }
        target_title = resume.title
        target_content = resume.content or {}
    else:
        target = {
            "id": target_version.id,
            "version_number": target_version.version_number,
            "title": target_version.title,
            "created_at": target_version.created_at,
            "is_live": False,
        }
        target_title = target_version.title
        target_content = target_version.content or {}

    diff = compare_documents(
        base.title,
        base.content or {},
        target_title,
        target_content,
        include_unchanged=include_unchanged,
    )
    return VersionCompareResponse.model_validate(
        {
            "base": VersionRef.model_validate(
                {
                    "id": base.id,
                    "version_number": base.version_number,
                    "title": base.title,
                    "created_at": base.created_at,
                }
            ),
            "target": target,
            **diff,
        }
    )


@router.get("/{resume_id:uuid}/versions", response_model=list[VersionSummary])
def list_versions_endpoint(
    resume_id: UUID,
    db: DatabaseSession,
    current_user: CurrentUser,
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    source_type: _SOURCE_TYPES | None = Query(default=None),
) -> list[VersionSummary]:
    """List version metadata for an owned resume, newest version first."""

    resume = get_owned_resume(db, resume_id, current_user.id)
    if resume is None:
        raise _not_found("Resume")

    current_hash = _current_hash(resume)
    versions = list_owned_versions(
        db,
        resume_id,
        current_user.id,
        source_type=source_type,
        limit=limit,
        offset=offset,
    )
    return [VersionSummary.model_validate(version_summary_dict(version, current_hash)) for version in versions]


@router.post(
    "/{resume_id:uuid}/versions",
    response_model=VersionDetail,
    dependencies=[Depends(require_same_origin)],
)
def create_version_endpoint(
    request: Request,
    response: Response,
    resume_id: UUID,
    payload: CreateVersionRequest,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> VersionDetail:
    """Create a manual immutable checkpoint (201) or return the existing one (200)."""

    enforce_rate_limit(
        request,
        scope="versions_create",
        limit=60,
        window_seconds=60,
        identity=f"user:{current_user.id}",
    )

    resume = get_owned_resume(db, resume_id, current_user.id)
    if resume is None:
        raise _not_found("Resume")

    try:
        version, created = create_version_snapshot(
            db,
            resume,
            source_type=VersionSourceType.MANUAL,
            change_summary=payload.change_summary,
            deduplicate=payload.deduplicate,
        )
        db.commit()
        db.refresh(version)
    except Exception:
        db.rollback()
        raise

    response.status_code = status.HTTP_201_CREATED if created else status.HTTP_200_OK
    return _detail(db, version, _current_hash(resume), created=created)


@router.post(
    "/{resume_id:uuid}/versions/compare",
    response_model=VersionCompareResponse,
    dependencies=[Depends(require_same_origin)],
)
def compare_versions_endpoint(
    resume_id: UUID,
    payload: CompareVersionsRequest,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> VersionCompareResponse:
    """Compare a base version against another version or the live resume."""

    resume = get_owned_resume(db, resume_id, current_user.id)
    if resume is None:
        raise _not_found("Resume")

    base = get_owned_version(db, resume_id, payload.base_version_id, current_user.id)
    if base is None:
        raise _not_found("Base version")

    target_version: ResumeVersion | None = None
    if payload.target_version_id is not None:
        target_version = get_owned_version(db, resume_id, payload.target_version_id, current_user.id)
        if target_version is None:
            raise _not_found("Target version")

    return _comparison_response(
        db,
        resume,
        base,
        target_version,
        include_unchanged=payload.include_unchanged,
    )


@router.get("/{resume_id:uuid}/versions/{version_id:uuid}", response_model=VersionDetail)
def get_version_endpoint(
    resume_id: UUID,
    version_id: UUID,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> VersionDetail:
    """Return one full immutable snapshot belonging to this resume."""

    resume = get_owned_resume(db, resume_id, current_user.id)
    if resume is None:
        raise _not_found("Resume")

    version = get_owned_version(db, resume_id, version_id, current_user.id)
    if version is None:
        raise _not_found("Version")

    return _detail(db, version, _current_hash(resume), created=True)


@router.get(
    "/{resume_id:uuid}/versions/{version_id:uuid}/compare",
    response_model=VersionCompareResponse,
)
def compare_version_with_base_endpoint(
    resume_id: UUID,
    version_id: UUID,
    db: DatabaseSession,
    current_user: CurrentUser,
    base_version_id: UUID = Query(...),
    include_unchanged: bool = Query(default=False),
) -> VersionCompareResponse:
    """Convenience alias: compare ``base_version_id`` to the version in the path."""

    resume = get_owned_resume(db, resume_id, current_user.id)
    if resume is None:
        raise _not_found("Resume")

    base = get_owned_version(db, resume_id, base_version_id, current_user.id)
    if base is None:
        raise _not_found("Base version")

    target = get_owned_version(db, resume_id, version_id, current_user.id)
    if target is None:
        raise _not_found("Target version")

    return _comparison_response(db, resume, base, target, include_unchanged=include_unchanged)


@router.post(
    "/{resume_id:uuid}/versions/{version_id:uuid}/restore",
    response_model=VersionRestoreResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_same_origin)],
)
def restore_version_endpoint(
    request: Request,
    resume_id: UUID,
    version_id: UUID,
    payload: RestoreVersionRequest,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> VersionRestoreResponse:
    """Restore a snapshot onto the live resume and append a new restore version."""

    enforce_rate_limit(
        request,
        scope="versions_restore",
        limit=30,
        window_seconds=60,
        identity=f"user:{current_user.id}",
    )

    resume = get_owned_resume(db, resume_id, current_user.id, for_update=True)
    if resume is None:
        raise _not_found("Resume")

    version = get_owned_version(db, resume_id, version_id, current_user.id)
    if version is None:
        raise _not_found("Version")

    if payload.expected_updated_at is not None:
        expected = _as_utc(payload.expected_updated_at)
        actual = _as_utc(resume.updated_at)
        if abs(expected - actual) > timedelta(seconds=1):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=_STALE_RESTORE_DETAIL)

    title = str(version.title or "").strip()
    if not title or len(title) > 255:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Snapshot title is invalid.")

    content = copy.deepcopy(version.content)
    if isinstance(content.get("meta"), dict):
        content["meta"] = {**content["meta"], "title": title}

    try:
        validate_canonical_content(content)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc

    try:
        resume.title = title
        resume.content = content
        db.flush()
        new_version, _ = create_version_snapshot(
            db,
            resume,
            source_type=VersionSourceType.RESTORE,
            change_summary=payload.change_summary or f"Restored from version {version.version_number}",
            restored_from_version_id=version.id,
            deduplicate=False,
        )
        db.commit()
        db.refresh(resume)
        db.refresh(new_version)
    except Exception:
        db.rollback()
        raise

    return VersionRestoreResponse.model_validate(
        {
            "resume": ResumeResponse.model_validate(resume),
            "version": _detail(db, new_version, _current_hash(resume), created=True),
        }
    )
