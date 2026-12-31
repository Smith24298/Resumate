"""Pydantic request and response contracts for the Document Studio."""

from __future__ import annotations

from datetime import datetime
from typing import Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.modules.documents.models import DocumentKind

ALLOWED_TONES: frozenset[str] = frozenset({"professional", "warm", "concise", "confident"})
TONE_ERROR = "tone must be one of professional, warm, concise, confident"
MAX_HEADLINE_CHARS = 220


class EvidenceCitation(BaseModel):
    resume_id: UUID | None = None
    section_id: str | None = None
    section_title: str
    snippet: str


class DocumentKindInfo(BaseModel):
    kind: DocumentKind
    label: str
    description: str
    default_tone: str
    suggested_max_chars: int


KIND_INFO: dict[DocumentKind, DocumentKindInfo] = {
    DocumentKind.COVER_LETTER: DocumentKindInfo(
        kind=DocumentKind.COVER_LETTER,
        label="Cover Letter",
        description="A role-specific letter grounded in your real resume accomplishments and skills.",
        default_tone="professional",
        suggested_max_chars=2500,
    ),
    DocumentKind.THANK_YOU_NOTE: DocumentKindInfo(
        kind=DocumentKind.THANK_YOU_NOTE,
        label="Thank-You Note",
        description="A warm post-interview note with a subject line and grounded highlights.",
        default_tone="warm",
        suggested_max_chars=1200,
    ),
    DocumentKind.FOLLOW_UP_EMAIL: DocumentKindInfo(
        kind=DocumentKind.FOLLOW_UP_EMAIL,
        label="Follow-Up Email",
        description="A polite check-in email with a subject line and relevant evidence.",
        default_tone="professional",
        suggested_max_chars=1200,
    ),
    DocumentKind.LINKEDIN_ABOUT: DocumentKindInfo(
        kind=DocumentKind.LINKEDIN_ABOUT,
        label="LinkedIn About",
        description="A first-person professional summary using only facts from your resume.",
        default_tone="confident",
        suggested_max_chars=2000,
    ),
    DocumentKind.LINKEDIN_HEADLINE: DocumentKindInfo(
        kind=DocumentKind.LINKEDIN_HEADLINE,
        label="LinkedIn Headline",
        description="A single-line headline pairing your role with your top verified skills.",
        default_tone="professional",
        suggested_max_chars=MAX_HEADLINE_CHARS,
    ),
    DocumentKind.NETWORKING_MESSAGE: DocumentKindInfo(
        kind=DocumentKind.NETWORKING_MESSAGE,
        label="Networking Message",
        description="A short, courteous outreach message for referrals and informational chats.",
        default_tone="warm",
        suggested_max_chars=900,
    ),
}


def build_document_title(kind: DocumentKind, *, role_title: str = "", company: str = "") -> str:
    """Build a concise default title from available target context."""

    label = KIND_INFO[kind].label
    role = role_title.strip()
    org = company.strip()
    if role and org:
        title = f"{label} — {role} at {org}"
    elif role:
        title = f"{label} — {role}"
    elif org:
        title = f"{label} — {org}"
    else:
        title = label
    return title[:255]


def _validate_tone_value(value: str) -> str:
    if value not in ALLOWED_TONES:
        raise ValueError(TONE_ERROR)
    return value


class GenerateDocumentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: DocumentKind
    resume_id: UUID
    title: str | None = Field(default=None, max_length=255)
    company: str = Field(default="", max_length=255)
    recipient_name: str = Field(default="", max_length=255)
    role_title: str = Field(default="", max_length=255)
    job_description: str = Field(default="", max_length=30000)
    job_id: UUID | None = None
    tone: str = Field(default="professional", max_length=32)
    custom_instructions: str = Field(default="", max_length=2000)
    use_llm: bool = False

    @field_validator("title", mode="before")
    @classmethod
    def _normalize_title(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip() or None
        return value

    @field_validator("company", "recipient_name", "role_title", mode="before")
    @classmethod
    def _strip_short_text(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @field_validator("tone")
    @classmethod
    def _validate_tone(cls, value: str) -> str:
        return _validate_tone_value(value)


class ManualDocumentCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: DocumentKind
    title: str = Field(min_length=1, max_length=255)
    content: str = Field(min_length=1, max_length=50000)
    source_resume_id: UUID | None = None
    company: str = Field(default="", max_length=255)
    recipient_name: str = Field(default="", max_length=255)
    role_title: str = Field(default="", max_length=255)
    job_description: str = Field(default="", max_length=30000)
    tone: str = Field(default="professional", max_length=32)
    status: Literal["draft", "final"] = "draft"

    @field_validator("title")
    @classmethod
    def _validate_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("title must not be blank")
        return cleaned

    @field_validator("content")
    @classmethod
    def _validate_content(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("content must not be blank")
        return value

    @field_validator("company", "recipient_name", "role_title", mode="before")
    @classmethod
    def _strip_short_text(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @field_validator("tone")
    @classmethod
    def _validate_tone(cls, value: str) -> str:
        return _validate_tone_value(value)


class UpdateDocumentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, max_length=255)
    content: str | None = Field(default=None, max_length=50000)
    company: str | None = Field(default=None, max_length=255)
    recipient_name: str | None = Field(default=None, max_length=255)
    role_title: str | None = Field(default=None, max_length=255)
    status: Literal["draft", "final"] | None = None
    change_note: str = Field(default="", max_length=500)

    @model_validator(mode="after")
    def _validate_patch(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("at least one field must be provided")
        for field_name in ("title", "content"):
            if field_name in self.model_fields_set:
                value = getattr(self, field_name)
                if value is None or not value.strip():
                    raise ValueError(f"{field_name} must be a non-empty string")
                if field_name == "title":
                    self.title = value.strip()
        for field_name in ("company", "recipient_name", "role_title"):
            if field_name in self.model_fields_set:
                value = getattr(self, field_name)
                if value is None:
                    raise ValueError(f"{field_name} cannot be null; use an empty string to clear")
                setattr(self, field_name, value.strip())
        if "status" in self.model_fields_set and self.status is None:
            raise ValueError("status cannot be null")
        self.change_note = self.change_note.strip()
        return self


class RegenerateDocumentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    custom_instructions: str | None = Field(default=None, max_length=2000)
    tone: str | None = Field(default=None, max_length=32)
    use_llm: bool = False

    @field_validator("custom_instructions", mode="before")
    @classmethod
    def _normalize_instructions(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip() or None
        return value

    @field_validator("tone")
    @classmethod
    def _validate_tone(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _validate_tone_value(value)


class RestoreDocumentRevisionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    change_note: str = Field(default="", max_length=500)

    @field_validator("change_note", mode="before")
    @classmethod
    def _strip_change_note(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class DocumentSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    kind: str
    title: str
    company: str
    role_title: str
    status: str
    tone: str
    version: int
    source_resume_id: UUID | None
    recipient_name: str
    created_at: datetime
    updated_at: datetime


class DocumentDetail(DocumentSummary):
    content: str
    job_description: str
    job_id: UUID | None
    custom_instructions: str
    evidence_sources: list[EvidenceCitation]
    warnings: list[str]
    provider: str
    used_fallback: bool


class DocumentPreviewResponse(BaseModel):
    kind: str
    title: str
    content: str
    evidence_sources: list[EvidenceCitation]
    warnings: list[str]
    provider: str
    used_fallback: bool


class DocumentRevisionSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    document_id: UUID
    version: int
    title: str
    content: str
    change_note: str
    provider: str
    warnings: list[str]
    created_at: datetime
