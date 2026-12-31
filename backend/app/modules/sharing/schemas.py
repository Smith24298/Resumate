"""Request and response schemas for the sharing module."""

from datetime import UTC, datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.modules.resumes.schemas import ResumeResponse
from app.modules.sharing.models import ShareRole

DEFAULT_SHARE_EXPIRY_DAYS = 7


def _normalize_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


class CreateShareRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: ShareRole = ShareRole.READER
    label: str = Field(default="", max_length=120)
    expires_at: datetime | None = None
    expires_in_hours: int | None = Field(default=None, ge=1, le=8760)
    version_id: UUID | None = None
    allow_download_pdf: bool = False

    @field_validator("label")
    @classmethod
    def clean_label(cls, value: str) -> str:
        return value.strip()

    @field_validator("expires_at")
    @classmethod
    def future_expires_at(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return None
        normalized = _normalize_utc(value)
        if normalized <= datetime.now(UTC):
            raise ValueError("expires_at must be in the future.")
        return normalized

    @model_validator(mode="after")
    def validate_expiry(self) -> "CreateShareRequest":
        if self.expires_at is not None and self.expires_in_hours is not None:
            raise ValueError("Provide either expires_at or expires_in_hours, not both.")
        return self


class UpdateShareRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    label: str | None = Field(default=None, max_length=120)
    role: ShareRole | None = None
    expires_at: datetime | None = None
    allow_download_pdf: bool | None = None

    @field_validator("label")
    @classmethod
    def clean_label(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return value.strip()

    @field_validator("expires_at")
    @classmethod
    def future_expires_at(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return None
        normalized = _normalize_utc(value)
        if normalized <= datetime.now(UTC):
            raise ValueError("expires_at must be in the future.")
        return normalized

    @model_validator(mode="after")
    def validate_update(self) -> "UpdateShareRequest":
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided for update.")
        if "label" in self.model_fields_set and self.label is None:
            raise ValueError("label cannot be null.")
        if "role" in self.model_fields_set and self.role is None:
            raise ValueError("role cannot be null.")
        if "allow_download_pdf" in self.model_fields_set and self.allow_download_pdf is None:
            raise ValueError("allow_download_pdf cannot be null.")
        return self


class OwnerCommentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    body: str = Field(min_length=1, max_length=4000)
    section_id: str | None = Field(default=None, max_length=64)
    parent_id: UUID | None = None

    @field_validator("body")
    @classmethod
    def clean_body(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Comment cannot be empty or whitespace.")
        return cleaned

    @field_validator("section_id")
    @classmethod
    def clean_section_id(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class PublicCommentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    author_name: str = Field(default="Reviewer", max_length=120)
    body: str = Field(min_length=1, max_length=4000)
    section_id: str | None = Field(default=None, max_length=64)
    parent_id: UUID | None = None

    @field_validator("author_name")
    @classmethod
    def clean_author_name(cls, value: str) -> str:
        return value.strip() or "Reviewer"

    @field_validator("body")
    @classmethod
    def clean_body(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Comment cannot be empty or whitespace.")
        return cleaned

    @field_validator("section_id")
    @classmethod
    def clean_section_id(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class ResolveCommentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    resolved: bool = True


class SuggestionCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    author_name: str = Field(default="Reviewer", max_length=120)
    section_id: str = Field(min_length=1, max_length=64)
    original_text: str = Field(min_length=1, max_length=8000)
    proposed_text: str = Field(max_length=8000)
    rationale: str = Field(default="", max_length=2000)

    @field_validator("author_name")
    @classmethod
    def clean_author_name(cls, value: str) -> str:
        return value.strip() or "Reviewer"

    @field_validator("rationale")
    @classmethod
    def clean_rationale(cls, value: str) -> str:
        return value.strip()

    @model_validator(mode="after")
    def validate_difference(self) -> "SuggestionCreateRequest":
        if self.original_text == self.proposed_text:
            raise ValueError("proposed_text must differ from original_text.")
        return self


class ApproveSuggestionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    review_note: str = Field(default="", max_length=1000)
    apply: bool = True

    @field_validator("review_note")
    @classmethod
    def clean_review_note(cls, value: str) -> str:
        return value.strip()


class RejectSuggestionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    review_note: str = Field(default="", max_length=1000)

    @field_validator("review_note")
    @classmethod
    def clean_review_note(cls, value: str) -> str:
        return value.strip()


class ShareLinkSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    resume_id: UUID
    role: str
    label: str
    expires_at: datetime | None
    revoked_at: datetime | None
    last_accessed_at: datetime | None
    access_count: int
    version_id: UUID | None
    pinned_version_number: int | None
    pinned: bool
    allow_download_pdf: bool
    comment_count: int
    pending_suggestions: int
    is_active: bool
    created_at: datetime
    updated_at: datetime


class ShareLinkCreated(ShareLinkSummary):
    token: str
    share_path: str


class ShareCommentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    share_id: UUID
    resume_id: UUID
    section_id: str | None
    parent_id: UUID | None
    author_name: str
    is_owner_author: bool
    body: str
    resolved: bool
    created_at: datetime
    updated_at: datetime


class SuggestedChangeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    share_id: UUID
    resume_id: UUID
    section_id: str
    author_name: str
    original_text: str
    proposed_text: str
    rationale: str
    status: str
    review_note: str | None
    reviewed_at: datetime | None
    applied_version_id: UUID | None
    created_at: datetime
    updated_at: datetime


class ReviewCounts(BaseModel):
    total_comments: int
    unresolved_comments: int
    pending_suggestions: int


class ResumeReviewBundle(BaseModel):
    shares: list[ShareLinkSummary]
    comments: list[ShareCommentOut]
    suggestions: list[SuggestedChangeOut]
    counts: ReviewCounts


class PublicShareView(BaseModel):
    share_id: UUID
    role: Literal["reader", "reviewer"]
    label: str
    expires_at: datetime | None
    allow_download_pdf: bool
    pinned: bool
    version_number: int | None
    title: str
    content: dict[str, Any]
    resume_updated_at: datetime
    owner_display_name: str
    comments: list[ShareCommentOut]
    suggestions: list[SuggestedChangeOut]


class ApproveSuggestionResponse(BaseModel):
    suggestion: SuggestedChangeOut
    applied: bool
    resume: ResumeResponse | None
    version_id: UUID | None
    message: str
