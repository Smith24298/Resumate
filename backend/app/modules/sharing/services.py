"""Core sharing business logic: token resolution, serialization, and approval."""

from __future__ import annotations

import copy
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.resume_text import extract_resume_facts
from app.core.security.tokens import generate_opaque_token, hash_opaque_token, validate_token_format
from app.modules.resumes.models import Resume
from app.modules.resumes.schemas import ResumeResponse, validate_canonical_content
from app.modules.sharing.models import ShareComment, ShareLink, ShareRole, SuggestedChange, SuggestionStatus
from app.modules.sharing.schemas import (
    DEFAULT_SHARE_EXPIRY_DAYS,
    ApproveSuggestionResponse,
    CreateShareRequest,
    PublicCommentRequest,
    ShareCommentOut,
    ShareLinkSummary,
    SuggestedChangeOut,
    SuggestionCreateRequest,
    UpdateShareRequest,
)
from app.modules.users.models import User
from app.modules.versions.models import ResumeVersion, VersionSourceType
from app.modules.versions.services import create_version_snapshot

# Structural keys inside section data are identifiers/markup, never editable text.
_NON_TEXT_KEYS = frozenset({"id", "type", "preset", "shape", "url", "href", "marks"})


def as_utc(value: datetime) -> datetime:
    """Normalize a database datetime (naive or aware) to UTC-aware."""
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def _aware_or_none(value: datetime | None) -> datetime | None:
    return None if value is None else as_utc(value)


def is_share_active(share: ShareLink, *, now: datetime | None = None) -> bool:
    """A share is active until revoked or expired."""
    if share.revoked_at is not None:
        return False
    if share.expires_at is not None and as_utc(share.expires_at) <= (now or datetime.now(UTC)):
        return False
    return True


def _not_found(detail: str = "Share link not found.") -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)


def _gone(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_410_GONE, detail=detail)


def _conflict(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=detail)


def _invalid(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=detail)


def get_owned_resume(db: Session, resume_id: UUID, user_id: UUID) -> Resume:
    resume = db.scalar(select(Resume).where(Resume.id == resume_id, Resume.user_id == user_id))
    if resume is None:
        raise _not_found("Resume not found.")
    return resume


def get_owned_share(db: Session, share_id: UUID, user_id: UUID) -> ShareLink:
    share = db.scalar(
        select(ShareLink)
        .join(Resume, Resume.id == ShareLink.resume_id)
        .where(ShareLink.id == share_id, Resume.user_id == user_id)
    )
    if share is None:
        raise _not_found("Share link not found.")
    return share


def get_owned_comment(db: Session, comment_id: UUID, user_id: UUID) -> ShareComment:
    comment = db.scalar(
        select(ShareComment)
        .join(ShareLink, ShareLink.id == ShareComment.share_id)
        .join(Resume, Resume.id == ShareComment.resume_id)
        .where(ShareComment.id == comment_id, Resume.user_id == user_id)
    )
    if comment is None:
        raise _not_found("Comment not found.")
    return comment


def get_owned_suggestion(db: Session, suggestion_id: UUID, user_id: UUID) -> SuggestedChange:
    suggestion = db.scalar(
        select(SuggestedChange)
        .join(ShareLink, ShareLink.id == SuggestedChange.share_id)
        .join(Resume, Resume.id == SuggestedChange.resume_id)
        .where(SuggestedChange.id == suggestion_id, Resume.user_id == user_id)
    )
    if suggestion is None:
        raise _not_found("Suggested change not found.")
    return suggestion


def grouped_share_counts(db: Session, share_ids: list[UUID]) -> tuple[dict[UUID, int], dict[UUID, int]]:
    """Return `(comment_counts, pending_suggestion_counts)` keyed by share id."""
    comment_counts: dict[UUID, int] = {}
    pending_counts: dict[UUID, int] = {}
    if not share_ids:
        return comment_counts, pending_counts

    for share_id, count in db.execute(
        select(ShareComment.share_id, func.count(ShareComment.id))
        .where(ShareComment.share_id.in_(share_ids))
        .group_by(ShareComment.share_id)
    ):
        comment_counts[share_id] = int(count)

    for share_id, count in db.execute(
        select(SuggestedChange.share_id, func.count(SuggestedChange.id))
        .where(
            SuggestedChange.share_id.in_(share_ids),
            SuggestedChange.status == SuggestionStatus.PENDING,
        )
        .group_by(SuggestedChange.share_id)
    ):
        pending_counts[share_id] = int(count)

    return comment_counts, pending_counts


def serialize_share_summary(
    db: Session,
    share: ShareLink,
    *,
    comment_count: int | None = None,
    pending_suggestions: int | None = None,
) -> ShareLinkSummary:
    if comment_count is None or pending_suggestions is None:
        comments, pending = grouped_share_counts(db, [share.id])
        comment_count = comment_count if comment_count is not None else comments.get(share.id, 0)
        pending_suggestions = pending_suggestions if pending_suggestions is not None else pending.get(share.id, 0)

    role = share.role.value if isinstance(share.role, ShareRole) else str(share.role)
    return ShareLinkSummary(
        id=share.id,
        resume_id=share.resume_id,
        role=role,
        label=share.label,
        expires_at=_aware_or_none(share.expires_at),
        revoked_at=_aware_or_none(share.revoked_at),
        last_accessed_at=_aware_or_none(share.last_accessed_at),
        access_count=int(share.access_count or 0),
        version_id=share.version_id,
        pinned_version_number=share.pinned_version_number,
        pinned=share.pinned_content is not None,
        allow_download_pdf=bool(share.allow_download_pdf),
        comment_count=int(comment_count),
        pending_suggestions=int(pending_suggestions),
        is_active=is_share_active(share),
        created_at=as_utc(share.created_at),
        updated_at=as_utc(share.updated_at),
    )


def serialize_comment(comment: ShareComment) -> ShareCommentOut:
    return ShareCommentOut(
        id=comment.id,
        share_id=comment.share_id,
        resume_id=comment.resume_id,
        section_id=comment.section_id,
        parent_id=comment.parent_id,
        author_name=comment.author_name,
        is_owner_author=bool(comment.is_owner_author),
        body=comment.body,
        resolved=bool(comment.resolved),
        created_at=as_utc(comment.created_at),
        updated_at=as_utc(comment.updated_at),
    )


def serialize_suggestion(suggestion: SuggestedChange, *, public: bool = False) -> SuggestedChangeOut:
    status_value = suggestion.status.value if isinstance(suggestion.status, SuggestionStatus) else str(suggestion.status)
    return SuggestedChangeOut(
        id=suggestion.id,
        share_id=suggestion.share_id,
        resume_id=suggestion.resume_id,
        section_id=suggestion.section_id,
        author_name=suggestion.author_name,
        original_text=suggestion.original_text,
        proposed_text=suggestion.proposed_text,
        rationale=suggestion.rationale,
        status=status_value,
        review_note=None if public else suggestion.review_note,
        reviewed_at=_aware_or_none(suggestion.reviewed_at),
        applied_version_id=suggestion.applied_version_id,
        created_at=as_utc(suggestion.created_at),
        updated_at=as_utc(suggestion.updated_at),
    )


def create_share(
    db: Session,
    *,
    resume: Resume,
    user_id: UUID,
    payload: CreateShareRequest,
) -> tuple[ShareLink, str]:
    """Generate a URL-safe capability token and persist only its SHA-256 hash.

    Returns `(share, raw_token)`; the plaintext token is never stored.
    """
    now = datetime.now(UTC)
    pinned_version: ResumeVersion | None = None
    if payload.version_id is not None:
        pinned_version = db.scalar(
            select(ResumeVersion).where(
                ResumeVersion.id == payload.version_id,
                ResumeVersion.resume_id == resume.id,
            )
        )
        if pinned_version is None:
            raise _not_found("Version not found.")

    if payload.expires_at is not None:
        expires_at = as_utc(payload.expires_at)
    elif payload.expires_in_hours is not None:
        expires_at = now + timedelta(hours=payload.expires_in_hours)
    else:
        expires_at = now + timedelta(days=DEFAULT_SHARE_EXPIRY_DAYS)

    raw_token = generate_opaque_token(32)
    share = ShareLink(
        resume_id=resume.id,
        created_by_id=user_id,
        token_hash=hash_opaque_token(raw_token),
        role=payload.role,
        label=payload.label,
        expires_at=expires_at,
        version_id=pinned_version.id if pinned_version else None,
        pinned_version_number=pinned_version.version_number if pinned_version else None,
        pinned_title=pinned_version.title if pinned_version else None,
        pinned_content=copy.deepcopy(pinned_version.content) if pinned_version else None,
        allow_download_pdf=payload.allow_download_pdf,
    )
    db.add(share)
    db.commit()
    db.refresh(share)
    return share, raw_token


def update_share(db: Session, share: ShareLink, payload: UpdateShareRequest) -> ShareLink:
    fields_set = payload.model_fields_set
    if "label" in fields_set:
        share.label = payload.label or ""
    if "role" in fields_set:
        share.role = payload.role
    if "expires_at" in fields_set:
        # Explicit null clears expiration; omitted leaves it unchanged.
        share.expires_at = as_utc(payload.expires_at) if payload.expires_at is not None else None
    if "allow_download_pdf" in fields_set:
        share.allow_download_pdf = bool(payload.allow_download_pdf)
    db.commit()
    db.refresh(share)
    return share


def revoke_share(db: Session, share: ShareLink) -> ShareLink:
    if share.revoked_at is None:
        share.revoked_at = datetime.now(UTC)
        db.commit()
        db.refresh(share)
    return share


def parse_share_token(token: str) -> str:
    """Validate token shape without leaking whether a token exists."""
    if not validate_token_format(token, min_length=20, max_length=200):
        raise _not_found()
    return hash_opaque_token(token)


def resolve_share_by_hash(db: Session, token_hash: str) -> ShareLink:
    share = db.scalar(select(ShareLink).where(ShareLink.token_hash == token_hash))
    if share is None:
        raise _not_found()
    if share.revoked_at is not None:
        raise _gone("This share link has been revoked.")
    if share.expires_at is not None and as_utc(share.expires_at) <= datetime.now(UTC):
        raise _gone("This share link has expired.")
    return share


def resolve_share_token(db: Session, token: str) -> ShareLink:
    return resolve_share_by_hash(db, parse_share_token(token))


@dataclass
class SharedDocument:
    resume: Resume
    owner_display_name: str
    title: str
    content: dict[str, Any]
    updated_at: datetime
    pinned: bool
    version_number: int | None


def resolve_shared_document(db: Session, share: ShareLink) -> SharedDocument:
    """Resolve the immutable pinned snapshot or the live resume for a share."""
    resume = db.get(Resume, share.resume_id)
    if resume is None:
        raise _gone("The shared resume is no longer available.")
    owner = db.get(User, resume.user_id)
    owner_name = owner.full_name if owner is not None else "Resume owner"

    if share.pinned_content is not None:
        return SharedDocument(
            resume=resume,
            owner_display_name=owner_name,
            title=str(share.pinned_title or resume.title),
            content=copy.deepcopy(share.pinned_content),
            updated_at=as_utc(share.created_at),
            pinned=True,
            version_number=share.pinned_version_number,
        )

    return SharedDocument(
        resume=resume,
        owner_display_name=owner_name,
        title=resume.title,
        content=resume.content,
        updated_at=as_utc(resume.updated_at),
        pinned=False,
        version_number=share.pinned_version_number,
    )


def get_section(content: dict[str, Any], section_id: str) -> dict[str, Any] | None:
    sections = content.get("sections")
    if not isinstance(sections, list):
        return None
    for section in sections:
        if isinstance(section, dict) and section.get("id") == section_id:
            return section
    return None


def _iter_text_slots(value: Any) -> Iterator[tuple[Any, str | int, str]]:
    """Yield mutable `(container, key_or_index, string)` text leaves in section data."""
    if isinstance(value, dict):
        for key, child in value.items():
            if key in _NON_TEXT_KEYS:
                continue
            if isinstance(child, str):
                yield value, key, child
            elif isinstance(child, (dict, list)):
                yield from _iter_text_slots(child)
    elif isinstance(value, list):
        for index, child in enumerate(value):
            if isinstance(child, str):
                yield value, index, child
            elif isinstance(child, (dict, list)):
                yield from _iter_text_slots(child)


def count_section_matches(section: dict[str, Any], original_text: str) -> int:
    data = section.get("data")
    if not isinstance(data, (dict, list)):
        return 0
    return sum(text.count(original_text) for _, _, text in _iter_text_slots(data))


def apply_section_replacement(section: dict[str, Any], original_text: str, proposed_text: str) -> int:
    """Replace `original_text` in section data string leaves; return match count."""
    data = section.get("data")
    if not isinstance(data, (dict, list)):
        return 0
    count = 0
    for container, key, text in list(_iter_text_slots(data)):
        matches = text.count(original_text)
        if matches:
            container[key] = text.replace(original_text, proposed_text)
            count += matches
    return count


def flatten_content_text(content: dict[str, Any]) -> str:
    """Render real resume text for the public PDF fallback."""
    facts = extract_resume_facts(content)
    lines = [facts.full_name, facts.headline, facts.all_text]
    return "\n".join(line.strip() for line in lines if line and line.strip())


def record_share_access(db: Session, share: ShareLink) -> None:
    share.access_count = int(share.access_count or 0) + 1
    share.last_accessed_at = datetime.now(UTC)
    db.commit()
    db.refresh(share)


def create_owner_comment(
    db: Session,
    *,
    share: ShareLink,
    user: User,
    body: str,
    section_id: str | None,
    parent_id: UUID | None,
) -> ShareComment:
    if parent_id is not None:
        parent = db.scalar(select(ShareComment).where(ShareComment.id == parent_id, ShareComment.share_id == share.id))
        if parent is None:
            raise _not_found("Parent comment not found.")
    comment = ShareComment(
        share_id=share.id,
        resume_id=share.resume_id,
        author_user_id=user.id,
        author_name=user.full_name,
        is_owner_author=True,
        body=body,
        section_id=section_id,
        parent_id=parent_id,
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return comment


def create_public_comment(
    db: Session,
    *,
    share: ShareLink,
    document: SharedDocument,
    payload: PublicCommentRequest,
    author_user_id: UUID | None,
) -> ShareComment:
    if payload.section_id is not None and get_section(document.content, payload.section_id) is None:
        raise _invalid("section_id does not exist in this resume.")
    if payload.parent_id is not None:
        parent = db.scalar(select(ShareComment).where(ShareComment.id == payload.parent_id, ShareComment.share_id == share.id))
        if parent is None:
            raise _not_found("Parent comment not found.")

    is_owner_author = author_user_id is not None and author_user_id == document.resume.user_id
    author_name = document.owner_display_name if is_owner_author else payload.author_name
    comment = ShareComment(
        share_id=share.id,
        resume_id=share.resume_id,
        author_user_id=author_user_id,
        author_name=author_name,
        is_owner_author=is_owner_author,
        body=payload.body,
        section_id=payload.section_id,
        parent_id=payload.parent_id,
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return comment


def create_public_suggestion(
    db: Session,
    *,
    share: ShareLink,
    document: SharedDocument,
    payload: SuggestionCreateRequest,
    author_user_id: UUID | None,
) -> SuggestedChangeOut:
    section = get_section(document.content, payload.section_id)
    if section is None:
        raise _invalid("section_id does not exist in this resume.")
    if count_section_matches(section, payload.original_text) == 0:
        raise _invalid("original_text was not found in the specified section.")

    suggestion = SuggestedChange(
        share_id=share.id,
        resume_id=share.resume_id,
        author_user_id=author_user_id,
        author_name=payload.author_name,
        section_id=payload.section_id,
        original_text=payload.original_text,
        proposed_text=payload.proposed_text,
        rationale=payload.rationale,
        status=SuggestionStatus.PENDING,
    )
    db.add(suggestion)
    db.commit()
    db.refresh(suggestion)
    return serialize_suggestion(suggestion, public=True)


def review_comment_resolved(db: Session, comment: ShareComment, *, resolved: bool) -> ShareComment:
    comment.resolved = resolved
    db.commit()
    db.refresh(comment)
    return comment


def approve_suggestion(
    db: Session,
    suggestion: SuggestedChange,
    *,
    review_note: str = "",
    apply: bool = True,
) -> ApproveSuggestionResponse:
    """Approve a pending suggestion, optionally applying its exact replacement."""
    if suggestion.status != SuggestionStatus.PENDING:
        raise _conflict("Suggestion has already been reviewed.")

    if not apply:
        suggestion.status = SuggestionStatus.APPROVED
        suggestion.review_note = review_note
        suggestion.reviewed_at = datetime.now(UTC)
        db.commit()
        db.refresh(suggestion)
        return ApproveSuggestionResponse(
            suggestion=serialize_suggestion(suggestion),
            applied=False,
            resume=None,
            version_id=None,
            message="Suggestion approved without applying to document.",
        )

    resume = db.scalar(select(Resume).where(Resume.id == suggestion.resume_id).with_for_update())
    if resume is None:
        raise _not_found("Resume not found.")

    new_content = copy.deepcopy(resume.content)
    section = get_section(new_content, suggestion.section_id)
    if section is None:
        raise _conflict("Target section no longer exists in the resume.")
    replacements = apply_section_replacement(section, suggestion.original_text, suggestion.proposed_text)
    if replacements == 0:
        raise _conflict("Original text no longer matches the section; edit or reject this suggestion instead.")

    try:
        validate_canonical_content(new_content)
    except ValueError as exc:
        raise _invalid(f"Applying this suggestion would produce an invalid resume: {exc}") from exc

    resume.content = new_content
    suggestion.status = SuggestionStatus.APPROVED
    suggestion.review_note = review_note
    suggestion.reviewed_at = datetime.now(UTC)
    db.flush()

    version, _ = create_version_snapshot(
        db,
        resume,
        source_type=VersionSourceType.MANUAL,
        change_summary=f"Approved suggestion from {suggestion.author_name}",
        deduplicate=False,
    )
    suggestion.applied_version_id = version.id
    db.commit()
    db.refresh(resume)
    db.refresh(suggestion)
    return ApproveSuggestionResponse(
        suggestion=serialize_suggestion(suggestion),
        applied=True,
        resume=ResumeResponse.model_validate(resume),
        version_id=version.id,
        message="Suggestion approved and applied to the resume.",
    )


def reject_suggestion(db: Session, suggestion: SuggestedChange, *, review_note: str = "") -> SuggestedChangeOut:
    if suggestion.status != SuggestionStatus.PENDING:
        raise _conflict("Suggestion has already been reviewed.")
    suggestion.status = SuggestionStatus.REJECTED
    suggestion.review_note = review_note
    suggestion.reviewed_at = datetime.now(UTC)
    db.commit()
    db.refresh(suggestion)
    return serialize_suggestion(suggestion)
