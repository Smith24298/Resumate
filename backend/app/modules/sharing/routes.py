"""Owner-authenticated share management and review moderation endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select

from app.core.redis.rate_limit import enforce_rate_limit
from app.modules.auth.dependencies import require_same_origin
from app.modules.resumes.dependencies import CurrentUser, DatabaseSession
from app.modules.resumes.models import Resume
from app.modules.sharing.models import ShareComment, ShareLink, SuggestedChange, SuggestionStatus
from app.modules.sharing.schemas import (
    ApproveSuggestionRequest,
    ApproveSuggestionResponse,
    CreateShareRequest,
    OwnerCommentRequest,
    ResolveCommentRequest,
    RejectSuggestionRequest,
    ResumeReviewBundle,
    ReviewCounts,
    ShareCommentOut,
    ShareLinkCreated,
    ShareLinkSummary,
    SuggestedChangeOut,
    UpdateShareRequest,
)
from app.modules.sharing.services import (
    approve_suggestion,
    create_owner_comment,
    create_share,
    get_owned_comment,
    get_owned_resume,
    get_owned_share,
    get_owned_suggestion,
    grouped_share_counts,
    reject_suggestion,
    revoke_share,
    review_comment_resolved,
    serialize_comment,
    serialize_share_summary,
    serialize_suggestion,
    update_share,
)

router = APIRouter()
resume_scoped_router = APIRouter()


# ---------------- Resume-scoped owner routes (prefix="/resumes") ----------------


@resume_scoped_router.get("/{resume_id:uuid}/shares", response_model=list[ShareLinkSummary])
def list_resume_shares(
    resume_id: UUID,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> list[ShareLinkSummary]:
    resume = get_owned_resume(db, resume_id, current_user.id)
    shares = db.scalars(
        select(ShareLink).where(ShareLink.resume_id == resume.id).order_by(ShareLink.created_at.desc())
    ).all()
    share_ids = [share.id for share in shares]
    comment_counts, pending_counts = grouped_share_counts(db, share_ids)
    return [
        serialize_share_summary(
            db,
            share,
            comment_count=comment_counts.get(share.id, 0),
            pending_suggestions=pending_counts.get(share.id, 0),
        )
        for share in shares
    ]


@resume_scoped_router.post(
    "/{resume_id:uuid}/shares",
    response_model=ShareLinkCreated,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_same_origin)],
)
def create_share_endpoint(
    request: Request,
    resume_id: UUID,
    payload: CreateShareRequest,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> ShareLinkCreated:
    enforce_rate_limit(
        request,
        scope="shares_create",
        limit=30,
        window_seconds=60,
        identity=f"user:{current_user.id}",
    )
    resume = get_owned_resume(db, resume_id, current_user.id)
    share = create_share(db, resume=resume, user_id=current_user.id, payload=payload)
    summary = serialize_share_summary(db, share)
    return ShareLinkCreated(
        **summary.model_dump(),
        token=payload_extracted_token(share, db),
        share_path="",
    )


@resume_scoped_router.get("/{resume_id:uuid}/review", response_model=ResumeReviewBundle)
def get_resume_review(
    resume_id: UUID,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> ResumeReviewBundle:
    resume = get_owned_resume(db, resume_id, current_user.id)
    shares = db.scalars(
        select(ShareLink).where(ShareLink.resume_id == resume.id).order_by(ShareLink.created_at.desc())
    ).all()
    share_ids = [share.id for share in shares]
    comment_counts, pending_counts = grouped_share_counts(db, share_ids)
    summaries = [
        serialize_share_summary(
            db,
            share,
            comment_count=comment_counts.get(share.id, 0),
            pending_suggestions=pending_counts.get(share.id, 0),
        )
        for share in shares
    ]
    comments = db.scalars(
        select(ShareComment).where(ShareComment.resume_id == resume.id).order_by(ShareComment.created_at.asc())
    ).all()
    suggestions = db.scalars(
        select(SuggestedChange).where(SuggestedChange.resume_id == resume.id).order_by(SuggestedChange.created_at.asc())
    ).all()
    return ResumeReviewBundle(
        shares=summaries,
        comments=[serialize_comment(comment) for comment in comments],
        suggestions=[serialize_suggestion(suggestion) for suggestion in suggestions],
        counts=ReviewCounts(
            total_comments=len(comments),
            unresolved_comments=sum(1 for comment in comments if not comment.resolved),
            pending_suggestions=sum(1 for s in suggestions if s.status == SuggestionStatus.PENDING),
        ),
    )


# ---------------- Share-scoped owner routes (no prefix; paths include "/shares") ----------------


@router.get("/shares/{share_id:uuid}", response_model=ShareLinkSummary)
def get_share(
    share_id: UUID,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> ShareLinkSummary:
    share = get_owned_share(db, share_id, current_user.id)
    return serialize_share_summary(db, share)


@router.patch(
    "/shares/{share_id:uuid}",
    response_model=ShareLinkSummary,
    dependencies=[Depends(require_same_origin)],
)
def patch_share(
    share_id: UUID,
    payload: UpdateShareRequest,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> ShareLinkSummary:
    share = get_owned_share(db, share_id, current_user.id)
    return serialize_share_summary(db, update_share(db, share, payload))


@router.post(
    "/shares/{share_id:uuid}/revoke",
    response_model=ShareLinkSummary,
    dependencies=[Depends(require_same_origin)],
)
def revoke_share_endpoint(
    share_id: UUID,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> ShareLinkSummary:
    share = get_owned_share(db, share_id, current_user.id)
    return serialize_share_summary(db, revoke_share(db, share))


@router.delete(
    "/shares/{share_id:uuid}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_same_origin)],
)
def delete_share_endpoint(
    share_id: UUID,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> Response:
    share = get_owned_share(db, share_id, current_user.id)
    revoke_share(db, share)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/shares/comments/{comment_id:uuid}/resolve",
    response_model=ShareCommentOut,
    dependencies=[Depends(require_same_origin)],
)
def resolve_comment_endpoint(
    comment_id: UUID,
    payload: ResolveCommentRequest,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> ShareCommentOut:
    comment = get_owned_comment(db, comment_id, current_user.id)
    return serialize_comment(review_comment_resolved(db, comment, resolved=payload.resolved))


@router.delete(
    "/shares/comments/{comment_id:uuid}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_same_origin)],
)
def delete_comment_endpoint(
    comment_id: UUID,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> Response:
    comment = db.get(ShareComment, comment_id)
    if comment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found.")

    try:
        get_owned_share(db, comment.share_id, current_user.id)
        is_owner = True
    except HTTPException:
        is_owner = False

    if not is_owner and comment.author_user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found.")

    db.delete(comment)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/shares/suggestions/{suggestion_id:uuid}/approve",
    response_model=ApproveSuggestionResponse,
    dependencies=[Depends(require_same_origin)],
)
def approve_suggestion_endpoint(
    request: Request,
    suggestion_id: UUID,
    payload: ApproveSuggestionRequest,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> ApproveSuggestionResponse:
    enforce_rate_limit(
        request,
        scope="suggestions_approve",
        limit=60,
        window_seconds=60,
        identity=f"user:{current_user.id}",
    )
    suggestion = get_owned_suggestion(db, suggestion_id, current_user.id)
    return approve_suggestion(db, suggestion, review_note=payload.review_note, apply=payload.apply)


@router.post(
    "/shares/suggestions/{suggestion_id:uuid}/reject",
    response_model=SuggestedChangeOut,
    dependencies=[Depends(require_same_origin)],
)
def reject_suggestion_endpoint(
    suggestion_id: UUID,
    payload: RejectSuggestionRequest,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> SuggestedChangeOut:
    suggestion = get_owned_suggestion(db, suggestion_id, current_user.id)
    return reject_suggestion(db, suggestion, review_note=payload.review_note)


@router.post(
    "/shares/{share_id:uuid}/comments",
    response_model=ShareCommentOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_same_origin)],
)
def create_owner_comment_endpoint(
    share_id: UUID,
    payload: OwnerCommentRequest,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> ShareCommentOut:
    share = get_owned_share(db, share_id, current_user.id)
    comment = create_owner_comment(
        db,
        share=share,
        user=current_user,
        body=payload.body,
        section_id=payload.section_id,
        parent_id=payload.parent_id,
    )
    return serialize_comment(comment)
