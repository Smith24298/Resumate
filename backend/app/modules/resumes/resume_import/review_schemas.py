"""Provider-independent extraction-review schemas.

This representation is intentionally separate from Resumate's canonical resume
document schema. It captures parser output for user review/selection/editing;
only confirmed selections are later converted into a canonical ResumeDocument.
"""

from __future__ import annotations

from datetime import datetime
from enum import StrEnum
from typing import Any, Literal
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field


class ReviewStatus(StrEnum):
    REVIEW_PENDING = "review_pending"
    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"
    FAILED = "failed"


class ReviewSource(BaseModel):
    model_config = ConfigDict(extra="forbid")

    filename: str
    parser: str = "affinda"
    parser_version: str | None = None


class ReviewWarning(BaseModel):
    """A non-fatal issue surfaced to the user during review."""

    model_config = ConfigDict(extra="forbid")

    code: str
    message: str
    path: str | None = None


JsonScalar = str | int | float | bool | None
JsonValue = JsonScalar | list[Any] | dict[str, Any]


class ReviewField(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(default_factory=lambda: str(uuid4()))
    key: str
    label: str
    value: JsonValue = None
    value_type: Literal[
        "string", "number", "boolean", "date", "object", "list", "null"
    ] = "string"
    selected: bool = True
    editable: bool = True
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    warning: str | None = None
    original_value: JsonValue = None
    source_path: str | None = None


class ReviewEntry(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(default_factory=lambda: str(uuid4()))
    selected: bool = True
    label: str | None = None
    fields: list[ReviewField] = Field(default_factory=list)
    warnings: list[ReviewWarning] = Field(default_factory=list)
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    source_path: str | None = None
    # Preserved provider-specific payload for this entry (not exposed in list UIs
    # by default, but kept for traceability/lossless review).
    source_data: JsonValue = None


class ReviewSection(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(default_factory=lambda: str(uuid4()))
    key: str
    label: str
    selected: bool = True
    entries: list[ReviewEntry] = Field(default_factory=list)
    warnings: list[ReviewWarning] = Field(default_factory=list)
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    source_path: str | None = None
    # Unknown/nested provider data that does not fit normalized fields.
    raw_source_data: JsonValue = None


class ExtractionReview(BaseModel):
    model_config = ConfigDict(extra="forbid")

    import_id: UUID
    status: ReviewStatus = ReviewStatus.REVIEW_PENDING
    source: ReviewSource
    sections: list[ReviewSection] = Field(default_factory=list)
    warnings: list[ReviewWarning] = Field(default_factory=list)


class ResumeImportResponse(BaseModel):
    """Public API response for an import/review record."""

    model_config = ConfigDict(extra="forbid")

    import_id: UUID
    status: ReviewStatus
    source: ReviewSource
    sections: list[ReviewSection]
    warnings: list[ReviewWarning] = Field(default_factory=list)
    resume_id: UUID | None = None
    created_at: datetime
    updated_at: datetime
    confirmed_at: datetime | None = None


class ReviewUpdateRequest(BaseModel):
    """Client-submitted review state. IDs must match the stored review."""

    model_config = ConfigDict(extra="forbid")

    sections: list[ReviewSection]
    warnings: list[ReviewWarning] | None = None
