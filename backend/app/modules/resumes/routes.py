from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.database.dependencies import get_db
from app.modules.auth.dependencies import get_current_user, require_same_origin
from app.modules.resumes.models import Resume
from app.modules.resumes.pdf import generate_resume_pdf
from app.modules.resumes.schemas import (
    ResumeCreate,
    ResumeResponse,
    ResumeUpdate,
)
from app.modules.resumes.services import (
    ResumeNotFoundError,
    create_resume,
    delete_resume,
    get_owned_resume,
    list_resumes,
    update_resume,
)
from app.modules.users.models import User

router = APIRouter(prefix="/resumes")


def _not_found() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Resume not found",
    )


@router.get("", response_model=list[ResumeResponse])
def list_my_resumes(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Resume]:
    """Return the current user's resumes, most recently updated first."""

    return list_resumes(db, current_user.id)


@router.post(
    "",
    response_model=ResumeResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_same_origin)],
)
def create_my_resume(
    payload: ResumeCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Resume:
    return create_resume(db, current_user.id, payload)


@router.get("/{resume_id}", response_model=ResumeResponse)
def get_my_resume(
    resume_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Resume:
    try:
        return get_owned_resume(db, current_user.id, resume_id)
    except ResumeNotFoundError as exc:
        raise _not_found() from exc


@router.get("/{resume_id}/pdf")
def download_my_resume_pdf(
    resume_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    try:
        resume = get_owned_resume(db, current_user.id, resume_id)
    except ResumeNotFoundError as exc:
        raise _not_found() from exc

    return Response(
        content=generate_resume_pdf(resume),
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="resume-{resume_id}.pdf"'
        },
    )


@router.patch(
    "/{resume_id}",
    response_model=ResumeResponse,
    dependencies=[Depends(require_same_origin)],
)
def update_my_resume(
    resume_id: UUID,
    payload: ResumeUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Resume:
    try:
        return update_resume(db, current_user.id, resume_id, payload)
    except ResumeNotFoundError as exc:
        raise _not_found() from exc


@router.delete(
    "/{resume_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_same_origin)],
)
def delete_my_resume(
    resume_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    try:
        delete_resume(db, current_user.id, resume_id)
    except ResumeNotFoundError as exc:
        raise _not_found() from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)
