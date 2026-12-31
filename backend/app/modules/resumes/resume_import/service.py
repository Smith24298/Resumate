"""Services for review-first resume imports.

Phase 2 scope:
- create import (parse via Affinda, build review, persist)
- fetch import (ownership-checked)
- patch review selections/edits (validated against stored structure)

Confirmation/canonical mapping is intentionally deferred to Phase 4.
"""

from __future__ import annotations

import io
import zipfile
from datetime import UTC, datetime
from pathlib import Path
from uuid import UUID

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.affinda.affinda_client import (
    AffindaClient,
    AffindaClientError,
    AffindaConnectionError,
    AffindaResponseError,
    AffindaTimeoutError,
)
from app.core.config import settings
from app.modules.resumes.document_validation import validate_resume_document
from app.modules.resumes.models import Resume, ResumeImport, ResumeImportStatus
from app.modules.resumes.resume_import.confirm_builder import (
    build_canonical_resume_document,
)
from app.modules.resumes.resume_import.review_builder import build_extraction_review
from app.modules.resumes.resume_import.review_schemas import (
    ExtractionReview,
    ResumeImportResponse,
    ReviewEntry,
    ReviewField,
    ReviewSection,
    ReviewStatus,
    ReviewUpdateRequest,
)

# ---------------------------------------------------------------------------
# Errors
# ---------------------------------------------------------------------------


class ResumeImportAccessError(Exception):
    def __init__(self, import_id: UUID):
        self.import_id = import_id
        super().__init__("Resume import not found.")


class ResumeImportStateError(Exception):
    def __init__(self, message: str):
        super().__init__(message)


# ---------------------------------------------------------------------------
# Validation helpers
# ---------------------------------------------------------------------------


def _allowed_extensions() -> set[str]:
    raw = settings.RESUME_IMPORT_ALLOWED_EXTENSIONS
    parts = [p.strip().lower() for p in raw.split(",") if p.strip()]
    normalized: set[str] = set()
    for part in parts:
        normalized.add(part if part.startswith(".") else f".{part}")
    return normalized or {".pdf", ".docx"}


def _validate_upload(filename: str, content_type: str | None, size: int) -> None:
    ext = Path(filename).suffix.lower()
    if ext not in _allowed_extensions():
        allowed = ", ".join(sorted(_allowed_extensions()))
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type '{ext or 'unknown'}'. Allowed: {allowed}.",
        )

    allowed_mime = {
        ".pdf": {"application/pdf"},
        ".docx": {
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/octet-stream",  # some browsers/tools
        },
    }
    if content_type:
        normalized_ct = content_type.split(";", 1)[0].strip().lower()
        expected = allowed_mime.get(ext, set())
        # Only reject when we have a known expected set and the type is clearly wrong.
        if expected and normalized_ct and normalized_ct not in expected and normalized_ct != "application/octet-stream":
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail=f"File content type '{normalized_ct}' does not match extension '{ext}'.",
            )

    max_bytes = settings.RESUME_IMPORT_MAX_BYTES
    if size <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if size > max_bytes:
        mb = max_bytes / (1024 * 1024)
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File is too large. Maximum size is {mb:.0f} MB.",
        )


MAX_DOCX_UNCOMPRESSED_BYTES = 100 * 1024 * 1024


def _validate_magic_bytes(ext: str, data: bytes) -> None:
    """Verify uploaded bytes actually match the claimed container format."""

    if ext == ".pdf":
        if not data.startswith(b"%PDF-"):
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="Uploaded file is not a valid PDF (missing %PDF header).",
            )
        return

    if ext == ".docx":
        if not data.startswith(b"PK\x03\x04"):
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="Uploaded file is not a valid DOCX archive.",
            )
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                names = set(archive.namelist())
                uncompressed = sum(info.file_size for info in archive.infolist())
                if uncompressed > max(settings.RESUME_IMPORT_MAX_BYTES * 20, MAX_DOCX_UNCOMPRESSED_BYTES):
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail="DOCX archive expands beyond the allowed size.",
                    )
                if "[Content_Types].xml" not in names or "word/document.xml" not in names:
                    raise HTTPException(
                        status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                        detail="Uploaded DOCX archive is missing Word document parts.",
                    )
        except zipfile.BadZipFile as exc:
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="Uploaded file is not a readable DOCX archive.",
            ) from exc


async def _read_upload(file: UploadFile) -> tuple[bytes, str, str | None, int]:
    filename = file.filename or "resume"
    content_type = file.content_type
    max_bytes = settings.RESUME_IMPORT_MAX_BYTES
    chunks: list[bytes] = []
    size = 0
    while True:
        chunk = await file.read(1024 * 1024)
        if not chunk:
            break
        size += len(chunk)
        if size > max_bytes:
            mb = max_bytes / (1024 * 1024)
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File is too large. Maximum size is {mb:.0f} MB.",
            )
        chunks.append(chunk)
    data = b"".join(chunks)
    size = len(data)
    _validate_upload(filename, content_type, size)
    _validate_magic_bytes(Path(filename).suffix.lower(), data)
    return data, filename, content_type, size


# ---------------------------------------------------------------------------
# Persistence / ownership
# ---------------------------------------------------------------------------


def _get_owned_import(db: Session, import_id: UUID, user_id: UUID) -> ResumeImport:
    record = db.get(ResumeImport, import_id)
    if record is None or record.user_id != user_id:
        raise ResumeImportAccessError(import_id)
    return record


def _get_owned_import_for_update(db: Session, import_id: UUID, user_id: UUID) -> ResumeImport:
    stmt = select(ResumeImport).where(ResumeImport.id == import_id).with_for_update()
    record = db.execute(stmt).scalar_one_or_none()
    if record is None or record.user_id != user_id:
        raise ResumeImportAccessError(import_id)
    return record


def _to_response(record: ResumeImport) -> ResumeImportResponse:
    review = ExtractionReview.model_validate(record.extraction_review)
    # Trust stored status/id over payload in case of drift.
    review.import_id = record.id
    review.status = ReviewStatus(record.status.value)
    return ResumeImportResponse(
        import_id=record.id,
        status=ReviewStatus(record.status.value),
        source=review.source,
        sections=review.sections,
        warnings=review.warnings,
        resume_id=record.resume_id,
        created_at=record.created_at,
        updated_at=record.updated_at,
        confirmed_at=record.confirmed_at,
    )


# ---------------------------------------------------------------------------
# Review patch validation (stable IDs / structure)
# ---------------------------------------------------------------------------


def _index_fields(section: ReviewSection) -> dict[str, ReviewField]:
    out: dict[str, ReviewField] = {}
    for entry in section.entries:
        for field in entry.fields:
            out[field.id] = field
    return out


def _validate_review_patch(stored: ExtractionReview, patch: ReviewUpdateRequest) -> ExtractionReview:
    """Apply allowed edits/selections while preserving stored structure/IDs.

    The client may change `selected` and editable field `value` (and warnings at
    top level). It may NOT add/remove/reorder sections/entries/fields or change
    identities/source metadata.
    """

    if len(patch.sections) != len(stored.sections):
        raise ResumeImportStateError("Review sections do not match the stored import.")

    merged_sections: list[ReviewSection] = []
    for stored_section, incoming_section in zip(stored.sections, patch.sections, strict=True):
        if incoming_section.id != stored_section.id or incoming_section.key != stored_section.key:
            raise ResumeImportStateError("Review section IDs do not match the stored import.")
        if len(incoming_section.entries) != len(stored_section.entries):
            raise ResumeImportStateError(f"Review entries for section '{stored_section.key}' do not match the stored import.")

        merged_entries: list[ReviewEntry] = []
        for stored_entry, incoming_entry in zip(stored_section.entries, incoming_section.entries, strict=True):
            if incoming_entry.id != stored_entry.id:
                raise ResumeImportStateError("Review entry IDs do not match the stored import.")
            if len(incoming_entry.fields) != len(stored_entry.fields):
                raise ResumeImportStateError("Review fields do not match the stored import.")

            merged_fields: list[ReviewField] = []
            for stored_field, incoming_field in zip(stored_entry.fields, incoming_entry.fields, strict=True):
                if incoming_field.id != stored_field.id or incoming_field.key != stored_field.key:
                    raise ResumeImportStateError("Review field IDs do not match the stored import.")
                if not stored_field.editable and incoming_field.value != stored_field.value:
                    raise ResumeImportStateError(f"Field '{stored_field.key}' is not editable.")

                merged_fields.append(
                    stored_field.model_copy(
                        update={
                            "selected": incoming_field.selected,
                            "value": incoming_field.value,
                            # Preserve provenance/confidence/original/source_path/editable/value_type/label/key/id.
                        }
                    )
                )

            merged_entries.append(
                stored_entry.model_copy(
                    update={
                        "selected": incoming_entry.selected,
                        "label": stored_entry.label,
                        "fields": merged_fields,
                        # preserve warnings/source_data/source_path/confidence
                    }
                )
            )

        merged_sections.append(
            stored_section.model_copy(
                update={
                    "selected": incoming_section.selected,
                    "entries": merged_entries,
                    # preserve label/key/warnings/raw_source_data/source_path/confidence
                }
            )
        )

    warnings = stored.warnings if patch.warnings is None else patch.warnings
    return stored.model_copy(update={"sections": merged_sections, "warnings": warnings})


# ---------------------------------------------------------------------------
# Public service operations
# ---------------------------------------------------------------------------


async def create_resume_import(
    db: Session,
    *,
    user_id: UUID,
    file: UploadFile,
    client: AffindaClient | None = None,
) -> ResumeImport:
    file_bytes, filename, content_type, _size = await _read_upload(file)

    affinda = client or AffindaClient()
    try:
        raw_response = await affinda.parse_resume(
            file_bytes=file_bytes,
            filename=filename,
            content_type=content_type,
        )
    except AffindaTimeoutError as exc:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Resume parsing timed out. Please try again.",
        ) from exc
    except AffindaConnectionError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Resume parser is unavailable. Please try again later.",
        ) from exc
    except AffindaResponseError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Resume parser returned an invalid response.",
        ) from exc
    except AffindaClientError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Resume parsing failed.",
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    parser_version = None
    meta = raw_response.get("meta") if isinstance(raw_response, dict) else None
    if isinstance(meta, dict):
        raw_version = meta.get("modelVersion") or meta.get("version")
        if raw_version is not None:
            parser_version = str(raw_version)

    if not isinstance(raw_response, dict):
        # Normalize to a dict for storage/review builder; builder also handles this.
        raw_response = {"raw": raw_response}

    record = ResumeImport(
        user_id=user_id,
        filename=filename,
        parser="affinda",
        parser_version=parser_version,
        status=ResumeImportStatus.REVIEW_PENDING,
        raw_parser_response=raw_response,
        extraction_review={},
        warnings=[],
    )
    db.add(record)
    try:
        db.flush()  # assigns record.id

        review = build_extraction_review(
            import_id=record.id,
            filename=filename,
            affinda_response=raw_response,
            parser_version=parser_version,
        )
        record.extraction_review = review.model_dump(mode="json")
        record.warnings = [w.model_dump(mode="json") for w in review.warnings]
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Parsed resume could not be converted into a reviewable import.",
        ) from exc
    db.refresh(record)
    return record


def get_resume_import(db: Session, *, import_id: UUID, user_id: UUID) -> ResumeImport:
    return _get_owned_import(db, import_id, user_id)


def list_resume_imports(
    db: Session,
    *,
    user_id: UUID,
    status_filter: ResumeImportStatus | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[ResumeImport]:
    stmt = select(ResumeImport).where(ResumeImport.user_id == user_id)
    if status_filter is not None:
        stmt = stmt.where(ResumeImport.status == status_filter)
    stmt = stmt.order_by(ResumeImport.created_at.desc(), ResumeImport.id.desc()).limit(limit).offset(offset)
    return list(db.scalars(stmt).all())


def cancel_resume_import(db: Session, *, import_id: UUID, user_id: UUID) -> ResumeImport:
    record = _get_owned_import_for_update(db, import_id, user_id)
    if record.status == ResumeImportStatus.CANCELLED:
        return record
    if record.status != ResumeImportStatus.REVIEW_PENDING:
        raise ResumeImportStateError("Only pending imports can be cancelled.")
    record.status = ResumeImportStatus.CANCELLED
    record.updated_at = datetime.now(UTC)
    db.commit()
    db.refresh(record)
    return record


def update_resume_import_review(
    db: Session,
    *,
    import_id: UUID,
    user_id: UUID,
    payload: ReviewUpdateRequest,
) -> ResumeImport:
    # Lock row to serialize concurrent review updates for the same import.
    record = _get_owned_import_for_update(db, import_id, user_id)
    if record.status != ResumeImportStatus.REVIEW_PENDING:
        raise ResumeImportStateError("Only pending imports can be edited.")

    stored = ExtractionReview.model_validate(record.extraction_review)
    try:
        merged = _validate_review_patch(stored, payload)
    except ResumeImportStateError:
        raise
    except Exception as exc:
        raise ResumeImportStateError("Invalid review update payload.") from exc

    record.extraction_review = merged.model_dump(mode="json")
    record.warnings = [w.model_dump(mode="json") for w in merged.warnings]
    record.updated_at = datetime.now(UTC)
    db.commit()
    db.refresh(record)
    return record


def serialize_resume_import(record: ResumeImport) -> ResumeImportResponse:
    return _to_response(record)


def confirm_resume_import(
    db: Session,
    *,
    import_id: UUID,
    user_id: UUID,
) -> Resume:
    # Lock the import row so concurrent confirms cannot both create resumes.
    record = _get_owned_import_for_update(db, import_id, user_id)

    if record.status == ResumeImportStatus.CONFIRMED and record.resume_id:
        existing = db.get(Resume, record.resume_id)
        if existing is not None and existing.user_id == user_id:
            return existing
        # Linked resume is missing unexpectedly; allow a guarded re-create below.
        missing_linked_resume = True
    else:
        missing_linked_resume = False

    if record.status not in {
        ResumeImportStatus.REVIEW_PENDING,
        ResumeImportStatus.CONFIRMED,
    }:
        raise ResumeImportStateError("Only pending imports can be confirmed.")

    if record.status == ResumeImportStatus.CONFIRMED and record.resume_id and not missing_linked_resume:
        # Should have been returned above.
        raise ResumeImportStateError("This import has already been confirmed.")
    if record.status == ResumeImportStatus.CONFIRMED and record.resume_id and missing_linked_resume:
        # Confirmed marker exists but linked resume row is gone; recreate guarded by row lock.
        pass
    if record.status == ResumeImportStatus.CONFIRMED and not record.resume_id:
        # Unexpected inconsistent state: confirmed marker without resume link.
        # Fall through to guarded recreate.
        pass

    review = ExtractionReview.model_validate(record.extraction_review)
    title_fallback = Path(record.filename).stem.replace("_", " ").replace("-", " ").strip() or "Imported Resume"
    document = build_canonical_resume_document(review, title_fallback=title_fallback)

    try:
        validate_resume_document(document)
    except Exception as exc:
        raise ResumeImportStateError(f"Imported resume content is invalid: {exc}") from exc

    resume = Resume(user_id=user_id, title=str(document["meta"]["title"]), content=document)
    db.add(resume)
    try:
        db.flush()  # get resume.id without committing
        from app.modules.versions.models import VersionSourceType
        from app.modules.versions.services import create_version_snapshot

        create_version_snapshot(
            db,
            resume,
            source_type=VersionSourceType.IMPORT,
            change_summary=f"Imported from {record.filename}"[:500],
            deduplicate=False,
        )
        record.resume_id = resume.id
        record.status = ResumeImportStatus.CONFIRMED
        record.confirmed_at = datetime.now(UTC)
        record.updated_at = datetime.now(UTC)
        db.commit()
    except IntegrityError:
        db.rollback()
        # A concurrent transaction may have confirmed first; return that resume.
        fresh = _get_owned_import(db, import_id, user_id)
        if fresh.status == ResumeImportStatus.CONFIRMED and fresh.resume_id:
            existing = db.get(Resume, fresh.resume_id)
            if existing is not None and existing.user_id == user_id:
                return existing
        raise
    except Exception:
        db.rollback()
        raise

    db.refresh(resume)
    return resume
