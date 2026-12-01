from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.modules.auth.dependencies import require_same_origin
from app.modules.resumes.dependencies import CurrentUser, DatabaseSession
from app.modules.resumes.schemas import (
    ResumeCreate,
    ResumeResponse,
    ResumeUpdate,
)
from app.modules.resumes.security import ResumeAccessError
from app.modules.resumes.services import (
    create_resume,
    delete_resume,
    get_resume,
    get_user_resumes,
    update_resume,
)

router = APIRouter()


def _raise_resume_not_found(exc: ResumeAccessError) -> None:
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Resume not found.",
    ) from exc


@router.post(
    "/",
    response_model=ResumeResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_same_origin)],
)
def create_resume_endpoint(
    payload: ResumeCreate,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> ResumeResponse:
    resume = create_resume(db, current_user.id, payload)
    return ResumeResponse.model_validate(resume)


@router.get(
    "/",
    response_model=list[ResumeResponse],
)
def get_user_resumes_endpoint(
    db: DatabaseSession,
    current_user: CurrentUser,
) -> list[ResumeResponse]:
    resumes = get_user_resumes(db, current_user.id)

    return [ResumeResponse.model_validate(resume) for resume in resumes]


@router.get(
    "/{resume_id}",
    response_model=ResumeResponse,
)
def get_resume_endpoint(
    resume_id: UUID,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> ResumeResponse:
    try:
        resume = get_resume(db, resume_id, current_user.id)
    except ResumeAccessError as exc:
        _raise_resume_not_found(exc)

    return ResumeResponse.model_validate(resume)


@router.patch(
    "/{resume_id}",
    response_model=ResumeResponse,
    dependencies=[Depends(require_same_origin)],
)
def update_resume_endpoint(
    resume_id: UUID,
    payload: ResumeUpdate,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> ResumeResponse:
    try:
        resume = update_resume(
            db,
            resume_id,
            current_user.id,
            payload,
        )
    except ResumeAccessError as exc:
        _raise_resume_not_found(exc)

    return ResumeResponse.model_validate(resume)


@router.delete(
    "/{resume_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    dependencies=[Depends(require_same_origin)],
)
def delete_resume_endpoint(
    resume_id: UUID,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> Response:
    try:
        delete_resume(db, resume_id, current_user.id)
    except ResumeAccessError as exc:
        _raise_resume_not_found(exc)

    return Response(status_code=status.HTTP_204_NO_CONTENT)
