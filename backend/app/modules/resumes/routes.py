"""Resume CRUD and PDF export HTTP routes.

Every route resolves an owned resume through `services.py`; a missing or foreign
resume is reported as 404 so existence does not leak. Mutations require the
same-origin guard. Export may accept unsaved editor state but never trusts
client-supplied LaTeX.
"""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.modules.auth.dependencies import require_same_origin
from app.modules.resumes.dependencies import CurrentUser, DatabaseSession
from app.modules.resumes.export_service import (
    content_disposition,
    export_resume_pdf,
    pdf_filename,
)
from app.modules.resumes.latex_compiler import LatexCompilationError
from app.modules.resumes.schemas import (
    ResumeCreate,
    ResumeExportRequest,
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


@router.post(
    "/{resume_id}/export/pdf",
    dependencies=[Depends(require_same_origin)],
)
def export_resume_pdf_endpoint(
    resume_id: UUID,
    db: DatabaseSession,
    current_user: CurrentUser,
    payload: ResumeExportRequest | None = None,
) -> Response:
    try:
        resume = get_resume(db, resume_id, current_user.id)
    except ResumeAccessError as exc:
        _raise_resume_not_found(exc)

    content = resume.content
    title = resume.title
    if payload is not None and payload.content is not None:
        # Export unsaved editor state only after validating it; never trust raw input.
        content = payload.content
        if payload.title is not None:
            title = payload.title

    try:
        result = export_resume_pdf(content)
    except LatexCompilationError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    except Exception as exc:
        # ResumeExportError and validation errors carry safe status/message.
        status_code = getattr(exc, "status_code", 422)
        detail = (
            str(exc)
            if getattr(exc, "status_code", None)
            else "Resume content is invalid and cannot be exported."
        )
        raise HTTPException(status_code=status_code, detail=detail) from exc

    filename = pdf_filename(title)
    return Response(
        content=result.pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": content_disposition(filename)},
    )
