"""Pydantic request and response schemas for resume version control."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.modules.resumes.schemas import ResumeResponse

VersionCompareChangeType = Literal["added", "removed", "modified", "unchanged"]
TextDiffType = Literal["added", "removed", "unchanged"]


class VersionSummary(BaseModel):
    """Metadata for one immutable version snapshot (no full document)."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    resume_id: UUID
    version_number: int
    source_type: str
    change_summary: str
    title: str
    content_hash: str
    restored_from_version_id: UUID | None
    created_at: datetime
    is_current: bool


class VersionDetail(VersionSummary):
    """Full snapshot detail including canonical resume content."""

    content: dict[str, Any]
    restored_from_version_number: int | None = None
    created: bool = True


class CreateVersionRequest(BaseModel):
    """Payload for creating a manual immutable checkpoint."""

    model_config = ConfigDict(extra="forbid")

    change_summary: str | None = Field(default=None, max_length=500)
    deduplicate: bool = True

    @field_validator("change_summary")
    @classmethod
    def normalize_change_summary(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class CompareVersionsRequest(BaseModel):
    """Payload for comparing a base version against another version or live state."""

    model_config = ConfigDict(extra="forbid")

    base_version_id: UUID
    target_version_id: UUID | None = None
    include_unchanged: bool = False


class RestoreVersionRequest(BaseModel):
    """Payload for restoring a snapshot onto the live resume."""

    model_config = ConfigDict(extra="forbid")

    change_summary: str | None = Field(default=None, max_length=500)
    expected_updated_at: datetime | None = None

    @field_validator("change_summary")
    @classmethod
    def normalize_change_summary(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class VersionRef(BaseModel):
    """Compact identifier for the base of a version comparison."""

    id: UUID
    version_number: int
    title: str
    created_at: datetime


class VersionCompareTarget(BaseModel):
    """Target of a version comparison (either a snapshot or the live resume)."""

    id: UUID | None
    version_number: int | None
    title: str
    created_at: datetime | None
    is_live: bool


class StringChange(BaseModel):
    before: str
    after: str


class VersionCompareSummary(BaseModel):
    added_sections: int
    removed_sections: int
    modified_sections: int
    unchanged_sections: int
    text_additions: int
    text_removals: int
    title_changed: bool
    template_changed: bool


class TextDiffLine(BaseModel):
    type: TextDiffType
    text: str


class SectionChange(BaseModel):
    section_id: str
    title: str
    shape: str
    change_type: VersionCompareChangeType
    summary: str
    before_text: list[str]
    after_text: list[str]
    text_diff: list[TextDiffLine]


class VersionCompareResponse(BaseModel):
    """Deterministic structured diff between two resume states."""

    base: VersionRef
    target: VersionCompareTarget
    summary: VersionCompareSummary
    title_change: StringChange | None
    template_change: StringChange | None
    section_changes: list[SectionChange]


class VersionRestoreResponse(BaseModel):
    """Result of restoring a snapshot: updated live resume plus the new version."""

    resume: ResumeResponse
    version: VersionDetail
