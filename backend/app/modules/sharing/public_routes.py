"""Public token-scoped share access endpoints.

Mounted under ``/api/v1/public``. A share token is a bearer capability: whoever
possesses it can access the shared resume within the share's role and expiry
bounds. Raw tokens are never stored or logged; only their SHA-256 hashes are
persisted.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Body, HTTPException, Request, Response, status
from sqlalchemy import select

from app.core.redis.rate_limit import enforce_rate_limit
from app.modules.resumes.dependencies import DatabaseSession
from app.modules.resumes.export_service import content_disposition, export_resume_pdf, pdf_filename
from app.modules.resumes.latex_compiler import LatexCompilationError
from app.modules.resumes.schemas import validate_canonical_content
from app.modules.sharing.models import ShareComment, ShareLink, ShareRole, SuggestedChange
from app.modules.sharing.schemas import (
    PublicCommentRequest,
    PublicShareView,
    ShareCommentOut,
    SuggestedChangeOut,
    SuggestionCreateRequest,
)
from app.modules.sharing.services import (
    create_public_comment,
    create_public_suggestion,
    record_share_access,
    resolve_share_token,
    resolve_shared_document,
    serialize_comment,
    serialize_suggestion,
)

router = APIRouter()


def _not_found() -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Share link not found.")


def _require_reviewer(share: ShareLink) -> None:
    if share.role != ShareRole.REVIEWER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This share link does not allow commenting or suggesting changes.",
        )


def _build_public_share_view(db, share: ShareLink) -> PublicShareView:
    document = resolve_shared_document(db, share)

    comments = db.scalars(
        select(ShareComment).where(ShareComment.share_id == share.id).order_by(ShareComment.created_at.asc())
    ).all()
    suggestions = db.scalars(
        select(SuggestedChange).where(SuggestedChange.share_id == share.id).order_by(SuggestedChange.created_at.asc())
    ).all()

    return PublicShareView(
        share_id=share.id,
        role=share.role.value if isinstance(share.role, ShareRole) else str(share.role),
        label=share.label,
        expires_at=share.expires_at,
        allow_download_pdf=bool(share.allow_download_pdf),
        pinned=share.pinned_content is not None,
        version_number=share.pinned_version_number,
        title=document.title,
        content=document.content,
        resume_updated_at=document.updated_at,
        owner_display_name=document.owner_display_name,
        comments=[serialize_comment(c) for c in comments],
        suggestions=[serialize_suggestion(s, public=True) for s in suggestions],
    )


@router.get("/shares/{token}", response_model=PublicShareView)
def resolve_public_share(
    token: str,
    db: DatabaseSession,
    request: Request,
) -> PublicShareView:
    """Resolve a share token and return the shared resume data.

    Returns 404 for invalid or unknown tokens and 410 for revoked/expired
    links, without distinguishing between the two.
    """
    enforce_rate_limit(
        request,
        scope="public_share_resolve",
        limit=60,
        window_seconds=60,
        identity=f"token:{token[:8]}",
    )
    share = resolve_share_token(db, token)

    # Record access (best-effort; never blocks the response).
    try:
        record_share_access(db, share)
    except Exception:
        db.rollback()

    return _build_public_share_view(db, share)


@router.post(
    "/shares/{token}/comments",
    response_model=ShareCommentOut,
    status_code=status.HTTP_201_CREATED,
)
def create_public_comment_endpoint(
    token: str,
    db: DatabaseSession,
    request: Request,
    payload: Any = Body(...),
) -> ShareCommentOut:
    """Add a reviewer comment to a shared resume (reviewer role required)."""
    enforce_rate_limit(
        request,
        scope="public_comment_create",
        limit=30,
        window_seconds=60,
        identity=f"token:{token[:8]}",
    )
    share = resolve_share_token(db, token)
    _require_reviewer(share)

    try:
        comment_payload = PublicCommentRequest(**payload)
    except Exception:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Invalid comment data.")

    document = resolve_shared_document(db, share)
    comment = create_public_comment(
        db,
        share=share,
        document=document,
        payload=comment_payload,
        author_user_id=None,
    )
    return serialize_comment(comment)


@router.post(
    "/shares/{token}/suggestions",
    response_model=SuggestedChangeOut,
    status_code=status.HTTP_201_CREATED,
)
def create_public_suggestion_endpoint(
    token: str,
    db: DatabaseSession,
    request: Request,
    payload: Any = Body(...),
) -> SuggestedChangeOut:
    """Submit a suggested text change (reviewer role required)."""
    enforce_rate_limit(
        request,
        scope="public_suggestion_create",
        limit=30,
        window_seconds=60,
        identity=f"token:{token[:8]}",
    )
    share = resolve_share_token(db, token)
    _require_reviewer(share)

    try:
        suggestion_payload = SuggestionCreateRequest(**payload)
    except Exception:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Invalid suggestion data.")

    document = resolve_shared_document(db, share)
    return create_public_suggestion(
        db,
        share=share,
        document=document,
        payload=suggestion_payload,
        author_user_id=None,
    )


@router.get("/shares/{token}/download/pdf")
def download_public_share_pdf(
    token: str,
    db: DatabaseSession,
    request: Request,
) -> Response:
    """Download the shared resume as PDF (only when ``allow_download_pdf`` is enabled)."""
    enforce_rate_limit(
        request,
        scope="public_pdf_download",
        limit=20,
        window_seconds=60,
        identity=f"token:{token[:8]}",
    )
    share = resolve_share_token(db, token)

    if not bool(share.allow_download_pdf):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="PDF download is not permitted for this share link.",
        )

    document = resolve_shared_document(db, share)

    try:
        validate_canonical_content(document.content)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc

    try:
        result = export_resume_pdf(document.content)
    except LatexCompilationError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    except Exception as exc:
        status_code = getattr(exc, "status_code", 422)
        detail = str(exc) if getattr(exc, "status_code", None) else "Resume content is invalid and cannot be exported."
        raise HTTPException(status_code=status_code, detail=detail) from exc

    filename = pdf_filename(document.title)
    return Response(
        content=result.pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": content_disposition(filename)},
    )
