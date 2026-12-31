import json
from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    ValidationError,
    field_validator,
    model_validator,
)

from app.modules.resumes.document_validation import (
    ResumeDocumentValidationError,
    validate_resume_document,
)

# A canonical resume document is large but bounded. This prevents an
# authenticated user from storing or exporting an unbounded JSON payload.
MAX_RESUME_CONTENT_BYTES = 256 * 1024


def _document_error_message(exc: ResumeDocumentValidationError) -> str:
    cause = exc.__cause__

    if isinstance(cause, ValidationError):
        first = cause.errors()[0]
        location = ".".join(str(part) for part in first.get("loc", ()))
        message = first.get("msg", "Invalid resume document")
        return f"{location}: {message}" if location else message

    return str(exc).splitlines()[0] or "Invalid resume document"


def validate_canonical_content(value: dict[str, Any]) -> dict[str, Any]:
    """Validate every resume write against the shared canonical schema.

    The original object is returned unchanged so empty strings, nulls, and
    unknown extension keys survive storage instead of being silently rewritten.
    """

    if not value:
        raise ValueError("Content cannot be empty.")

    try:
        serialized = json.dumps(value, allow_nan=False, ensure_ascii=False)
    except (TypeError, ValueError):
        raise ValueError("Content must contain valid JSON data.")

    if len(serialized.encode("utf-8")) > MAX_RESUME_CONTENT_BYTES:
        raise ValueError(f"Content must be no larger than {MAX_RESUME_CONTENT_BYTES // 1024} KiB.")

    try:
        validate_resume_document(value)
    except ResumeDocumentValidationError as exc:
        raise ValueError(f"Content does not match the canonical resume schema: {_document_error_message(exc)}") from exc

    return value


class ResumeBase(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    content: dict[str, Any]

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        value = value.strip()

        if not value:
            raise ValueError("Title cannot be empty or whitespace.")

        return value


class ResumeCreate(ResumeBase):
    """Schema for creating a resume."""

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: dict[str, Any]) -> dict[str, Any]:
        return validate_canonical_content(value)


class ResumeUpdate(BaseModel):
    """Schema for partially updating a resume."""

    title: str | None = Field(
        default=None,
        min_length=1,
        max_length=255,
    )

    content: dict[str, Any] | None = None

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str | None) -> str | None:
        if value is None:
            return value

        value = value.strip()

        if not value:
            raise ValueError("Title cannot be empty or whitespace.")

        return value

    @field_validator("content")
    @classmethod
    def validate_content(
        cls,
        value: dict[str, Any] | None,
    ) -> dict[str, Any] | None:
        if value is None:
            return value

        return validate_canonical_content(value)

    @model_validator(mode="after")
    def validate_update(self):
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided for update.")

        if "title" in self.model_fields_set and self.title is None:
            raise ValueError("Title cannot be null.")

        if "content" in self.model_fields_set and self.content is None:
            raise ValueError("Content cannot be null.")

        return self


class ResumeResponse(ResumeBase):
    """Schema returned when reading a resume."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    created_at: datetime
    updated_at: datetime


class ResumeExportRequest(BaseModel):
    """Optional unsaved editor state for PDF export."""

    title: str | None = Field(default=None, min_length=1, max_length=255)
    content: dict[str, Any] | None = None

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("Title cannot be empty or whitespace.")
        return value

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: dict[str, Any] | None) -> dict[str, Any] | None:
        if value is None:
            return value
        return validate_canonical_content(value)

    @model_validator(mode="after")
    def validate_payload(self):
        if self.model_fields_set and "content" in self.model_fields_set and self.content is None:
            raise ValueError("Content cannot be null.")
        if self.model_fields_set and "title" in self.model_fields_set and self.title is None:
            raise ValueError("Title cannot be null.")
        return self


class DuplicateResumeRequest(BaseModel):
    """Optional custom title for an atomically duplicated resume."""

    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, max_length=255)

    @field_validator("title")
    @classmethod
    def validate_optional_title(cls, value: str | None) -> str | None:
        if value is None:
            return value
        cleaned = value.strip()
        return cleaned or None


class ResumeImportSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    filename: str
    status: str
    resume_id: UUID | None
    error_message: str | None
    created_at: datetime
    updated_at: datetime
    confirmed_at: datetime | None
