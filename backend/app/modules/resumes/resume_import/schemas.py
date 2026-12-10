"""Public schemas for resume import review endpoints."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field

from app.modules.resumes.resume_import.review_schemas import (
    ExtractionReview,
    ResumeImportResponse,
    ReviewEntry,
    ReviewField,
    ReviewSection,
    ReviewStatus,
    ReviewUpdateRequest,
    ReviewWarning,
)

MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024  # 10 MiB default, configurable via settings.
ALLOWED_IMPORT_EXTENSIONS = {".pdf", ".docx"}
ALLOWED_IMPORT_MIME_TYPES = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


class ResumeImportErrorDetail(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str
    code: str = "import_error"


class ReviewPatchResponse(ResumeImportResponse):
    """Response after persisting review edits/selections."""


__all__ = [
    "ALLOWED_IMPORT_EXTENSIONS",
    "ALLOWED_IMPORT_MIME_TYPES",
    "ExtractionReview",
    "MAX_IMPORT_FILE_BYTES",
    "ResumeImportErrorDetail",
    "ResumeImportResponse",
    "ReviewEntry",
    "ReviewField",
    "ReviewPatchResponse",
    "ReviewSection",
    "ReviewStatus",
    "ReviewUpdateRequest",
    "ReviewWarning",
]
