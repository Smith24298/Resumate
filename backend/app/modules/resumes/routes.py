"""Resume CRUD and PDF export HTTP routes.

Every route resolves an owned resume through `services.py`; a missing or foreign
resume is reported as 404 so existence does not leak. Mutations require the
same-origin guard. Export may accept unsaved editor state but never trusts
client-supplied LaTeX.
"""

from typing import Literal
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Query,
    Response,
    UploadFile,
    status,
)

from app.modules.auth.dependencies import require_same_origin
from app.modules.resumes.dependencies import CurrentUser, DatabaseSession
from app.modules.resumes.export_service import (
    content_disposition,
    export_resume_pdf,
    pdf_filename,
)
from app.modules.resumes.latex_compiler import LatexCompilationError
from app.modules.resumes.models import ResumeImportStatus
from app.modules.resumes.resume_import.schemas import (
    ResumeImportResponse,
    ReviewPatchResponse,
    ReviewUpdateRequest,
)
from app.modules.resumes.resume_import.service import (
    ResumeImportAccessError,
    ResumeImportStateError,
    cancel_resume_import,
    confirm_resume_import,
    create_resume_import,
    get_resume_import,
    list_resume_imports,
    serialize_resume_import,
    update_resume_import_review,
)
from app.modules.resumes.schemas import (
    DuplicateResumeRequest,
    ResumeCreate,
    ResumeExportRequest,
    ResumeImportSummary,
    ResumeResponse,
    ResumeUpdate,
)
from app.modules.resumes.security import ResumeAccessError
from app.modules.resumes.services import (
    create_resume,
    delete_resume,
    duplicate_resume,
    get_resume,
    get_user_resumes,
    update_resume,
)

router = APIRouter()


def _raise_import_not_found(exc: ResumeImportAccessError) -> None:
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Resume import not found.",
    ) from exc


def _raise_resume_not_found(exc: ResumeAccessError) -> None:
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Resume not found.",
    ) from exc


@router.post(
    "/imports",
    response_model=ResumeImportResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_same_origin)],
)
async def create_resume_import_endpoint(
    db: DatabaseSession,
    current_user: CurrentUser,
    file: UploadFile = File(...),
) -> ResumeImportResponse:
    record = await create_resume_import(db, user_id=current_user.id, file=file)
    return serialize_resume_import(record)


@router.get("/imports", response_model=list[ResumeImportSummary])
def list_resume_imports_endpoint(
    db: DatabaseSession,
    current_user: CurrentUser,
    status_filter: ResumeImportStatus | None = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> list[ResumeImportSummary]:
    records = list_resume_imports(
        db,
        user_id=current_user.id,
        status_filter=status_filter,
        limit=limit,
        offset=offset,
    )
    return [ResumeImportSummary.model_validate(record) for record in records]


@router.post(
    "/imports/{import_id}/cancel",
    response_model=ResumeImportResponse,
    dependencies=[Depends(require_same_origin)],
)
def cancel_resume_import_endpoint(
    import_id: UUID,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> ResumeImportResponse:
    try:
        record = cancel_resume_import(db, import_id=import_id, user_id=current_user.id)
    except ResumeImportAccessError as exc:
        _raise_import_not_found(exc)
    except ResumeImportStateError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return serialize_resume_import(record)


@router.get(
    "/imports/{import_id}",
    response_model=ResumeImportResponse,
)
def get_resume_import_endpoint(
    import_id: UUID,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> ResumeImportResponse:
    try:
        record = get_resume_import(db, import_id=import_id, user_id=current_user.id)
    except ResumeImportAccessError as exc:
        _raise_import_not_found(exc)
    return serialize_resume_import(record)


@router.patch(
    "/imports/{import_id}/review",
    response_model=ReviewPatchResponse,
    dependencies=[Depends(require_same_origin)],
)
def patch_resume_import_review_endpoint(
    import_id: UUID,
    payload: ReviewUpdateRequest,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> ReviewPatchResponse:
    try:
        record = update_resume_import_review(
            db,
            import_id=import_id,
            user_id=current_user.id,
            payload=payload,
        )
    except ResumeImportAccessError as exc:
        _raise_import_not_found(exc)
    except ResumeImportStateError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    return ReviewPatchResponse.model_validate(serialize_resume_import(record).model_dump())


@router.post(
    "/imports/{import_id}/confirm",
    response_model=ResumeResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_same_origin)],
)
def confirm_resume_import_endpoint(
    import_id: UUID,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> ResumeResponse:
    try:
        resume = confirm_resume_import(db, import_id=import_id, user_id=current_user.id)
    except ResumeImportAccessError as exc:
        _raise_import_not_found(exc)
    except ResumeImportStateError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return ResumeResponse.model_validate(resume)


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
    q: str | None = Query(default=None, max_length=200),
    sort: Literal["updated_desc", "updated_asc", "created_desc", "created_asc", "title_asc", "title_desc"] = "updated_desc",
) -> list[ResumeResponse]:
    resumes = get_user_resumes(db, current_user.id, q=q, sort=sort)

    return [ResumeResponse.model_validate(resume) for resume in resumes]


@router.get(
    "/{resume_id:uuid}",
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
    "/{resume_id:uuid}",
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


@router.post(
    "/{resume_id:uuid}/duplicate",
    response_model=ResumeResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_same_origin)],
)
def duplicate_resume_endpoint(
    resume_id: UUID,
    db: DatabaseSession,
    current_user: CurrentUser,
    payload: DuplicateResumeRequest | None = None,
) -> ResumeResponse:
    try:
        duplicate = duplicate_resume(
            db,
            resume_id,
            current_user.id,
            title=payload.title if payload is not None else None,
        )
    except ResumeAccessError as exc:
        _raise_resume_not_found(exc)
    return ResumeResponse.model_validate(duplicate)


@router.delete(
    "/{resume_id:uuid}",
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
    "/{resume_id:uuid}/export/pdf",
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
        detail = str(exc) if getattr(exc, "status_code", None) else "Resume content is invalid and cannot be exported."
        raise HTTPException(status_code=status_code, detail=detail) from exc

    filename = pdf_filename(title)
    return Response(
        content=result.pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": content_disposition(filename)},
    )
