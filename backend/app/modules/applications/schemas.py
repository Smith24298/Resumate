"""Pydantic schemas for the applications module."""

from __future__ import annotations

import re
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.core.security.tokens import normalize_http_url
from app.modules.applications.models import ApplicationStage, Priority, TaskKind

ALLOWED_WORK_ARRANGEMENTS = {"", "remote", "hybrid", "onsite"}
CURRENCY_RE = re.compile(r"^[A-Za-z]{3}$")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def _strip_required(value: str, field_name: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{field_name} cannot be empty or whitespace.")
    if CONTROL_CHARS_RE.search(cleaned):
        raise ValueError(f"{field_name} contains unsupported control characters.")
    return cleaned


def _strip_optional_text(value: str | None, *, max_length: int) -> str:
    cleaned = (value or "").strip()
    if len(cleaned) > max_length:
        raise ValueError(f"Value must be at most {max_length} characters.")
    if CONTROL_CHARS_RE.search(cleaned):
        raise ValueError("Value contains unsupported control characters.")
    return cleaned


def _normalize_currency(value: str) -> str:
    cleaned = value.strip().upper()
    if not CURRENCY_RE.fullmatch(cleaned):
        raise ValueError("Currency must be a 3-letter ISO alphabetic code.")
    return cleaned


def _normalize_work_arrangement(value: str) -> str:
    cleaned = value.strip().lower()
    if cleaned not in ALLOWED_WORK_ARRANGEMENTS:
        raise ValueError("work_arrangement must be one of: '', 'remote', 'hybrid', 'onsite'.")
    return cleaned


def _normalize_optional_http_url(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    try:
        return normalize_http_url(cleaned)
    except ValueError as exc:
        raise ValueError(str(exc)) from exc


def _normalize_optional_email(value: str | None) -> str:
    cleaned = (value or "").strip()
    if not cleaned:
        return ""
    if len(cleaned) > 255 or not EMAIL_RE.fullmatch(cleaned):
        raise ValueError("Email must be a valid email address.")
    return cleaned.lower()


def _as_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def _coerce_bool_or_error(value: object, field_name: str) -> bool:
    if isinstance(value, bool):
        return value
    raise ValueError(f"{field_name} must be a boolean.")


class ApplicationSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    company: str
    role_title: str
    location: str
    work_arrangement: str
    stage: str
    priority: str
    applied_at: datetime | None
    salary_min: float | None
    salary_max: float | None
    currency: str
    source_url: str | None
    job_posting_id: UUID | None
    resume_id: UUID | None
    next_action_at: datetime | None
    next_action_label: str
    archived: bool
    open_tasks_count: int = 0
    overdue_tasks_count: int = 0
    created_at: datetime
    updated_at: datetime


class StageEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    application_id: UUID
    from_stage: str | None
    to_stage: str
    note: str
    created_at: datetime


class TaskResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    application_id: UUID
    title: str
    kind: str
    priority: str
    due_at: datetime | None
    completed_at: datetime | None
    is_completed: bool
    is_overdue: bool
    notes: str
    created_at: datetime
    updated_at: datetime


class TaskWithApplication(TaskResponse):
    company: str
    role_title: str
    application_stage: str


class ContactResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    application_id: UUID
    name: str
    role: str
    email: str
    phone: str
    linkedin_url: str
    notes: str
    created_at: datetime
    updated_at: datetime


class ApplicationDetail(ApplicationSummary):
    notes: str
    tasks: list[TaskResponse] = Field(default_factory=list)
    contacts: list[ContactResponse] = Field(default_factory=list)


class ApplicationCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    company: str = Field(min_length=1, max_length=255)
    role_title: str = Field(min_length=1, max_length=255)
    location: str = Field(default="", max_length=255)
    work_arrangement: str = Field(default="", max_length=32)
    stage: ApplicationStage = ApplicationStage.SAVED
    priority: Priority = Priority.NORMAL
    applied_at: datetime | None = None
    salary_min: float | None = Field(default=None, ge=0)
    salary_max: float | None = Field(default=None, ge=0)
    currency: str = Field(default="USD", min_length=3, max_length=8)
    source_url: str | None = Field(default=None, max_length=2048)
    job_posting_id: UUID | None = None
    resume_id: UUID | None = None
    notes: str = Field(default="", max_length=20000)
    next_action_at: datetime | None = None
    next_action_label: str = Field(default="", max_length=255)
    archived: bool = False
    stage_note: str = Field(default="", max_length=1000)

    @field_validator("company")
    @classmethod
    def validate_company(cls, value: str) -> str:
        return _strip_required(value, "Company")

    @field_validator("role_title")
    @classmethod
    def validate_role_title(cls, value: str) -> str:
        return _strip_required(value, "Role title")

    @field_validator("location", "next_action_label", "stage_note")
    @classmethod
    def validate_short_text(cls, value: str) -> str:
        return _strip_optional_text(value, max_length=1000)

    @field_validator("notes")
    @classmethod
    def validate_notes(cls, value: str) -> str:
        return _strip_optional_text(value, max_length=20000)

    @field_validator("work_arrangement")
    @classmethod
    def validate_work_arrangement(cls, value: str) -> str:
        return _normalize_work_arrangement(value)

    @field_validator("currency")
    @classmethod
    def validate_currency(cls, value: str) -> str:
        return _normalize_currency(value)

    @field_validator("source_url")
    @classmethod
    def validate_source_url(cls, value: str | None) -> str | None:
        return _normalize_optional_http_url(value)

    @field_validator("applied_at", "next_action_at")
    @classmethod
    def validate_datetimes(cls, value: datetime | None) -> datetime | None:
        return _as_utc(value)

    @model_validator(mode="after")
    def validate_salary_range(self) -> ApplicationCreateRequest:
        if self.salary_min is not None and self.salary_max is not None and self.salary_min > self.salary_max:
            raise ValueError("salary_min cannot be greater than salary_max.")
        return self


class ApplicationUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    company: str | None = Field(default=None, min_length=1, max_length=255)
    role_title: str | None = Field(default=None, min_length=1, max_length=255)
    location: str | None = Field(default=None, max_length=255)
    work_arrangement: str | None = Field(default=None, max_length=32)
    stage: ApplicationStage | None = None
    priority: Priority | None = None
    applied_at: datetime | None = None
    salary_min: float | None = Field(default=None, ge=0)
    salary_max: float | None = Field(default=None, ge=0)
    currency: str | None = Field(default=None, min_length=3, max_length=8)
    source_url: str | None = Field(default=None, max_length=2048)
    job_posting_id: UUID | None = None
    resume_id: UUID | None = None
    notes: str | None = Field(default=None, max_length=20000)
    next_action_at: datetime | None = None
    next_action_label: str | None = Field(default=None, max_length=255)
    archived: bool | None = None
    stage_note: str = Field(default="", max_length=1000)

    @field_validator("company")
    @classmethod
    def validate_company(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _strip_required(value, "Company")

    @field_validator("role_title")
    @classmethod
    def validate_role_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _strip_required(value, "Role title")

    @field_validator("location", "next_action_label", "stage_note")
    @classmethod
    def validate_short_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _strip_optional_text(value, max_length=1000)

    @field_validator("notes")
    @classmethod
    def validate_notes(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _strip_optional_text(value, max_length=20000)

    @field_validator("work_arrangement")
    @classmethod
    def validate_work_arrangement(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _normalize_work_arrangement(value)

    @field_validator("currency")
    @classmethod
    def validate_currency(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _normalize_currency(value)

    @field_validator("source_url")
    @classmethod
    def validate_source_url(cls, value: str | None) -> str | None:
        # Explicit null is allowed (clear). Non-empty validated.
        if value is None:
            return None
        return _normalize_optional_http_url(value)

    @field_validator("applied_at", "next_action_at")
    @classmethod
    def validate_datetimes(cls, value: datetime | None) -> datetime | None:
        return _as_utc(value)

    @model_validator(mode="before")
    @classmethod
    def reject_null_for_non_nullable(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data
        non_nullable = {
            "company",
            "role_title",
            "stage",
            "priority",
            "currency",
            "notes",
            "location",
            "work_arrangement",
            "next_action_label",
            "archived",
            "stage_note",
        }
        for field_name in non_nullable:
            if field_name in data and data[field_name] is None:
                raise ValueError(f"{field_name} cannot be null.")
        if "archived" in data:
            data["archived"] = _coerce_bool_or_error(data["archived"], "archived")
        return data

    @model_validator(mode="after")
    def validate_non_empty(self) -> ApplicationUpdateRequest:
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided.")
        return self


class StageChangeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    stage: ApplicationStage
    note: str = Field(default="", max_length=1000)

    @field_validator("note")
    @classmethod
    def validate_note(cls, value: str) -> str:
        return _strip_optional_text(value, max_length=1000)


class TaskCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=255)
    kind: TaskKind = TaskKind.FOLLOW_UP
    priority: Priority = Priority.NORMAL
    due_at: datetime | None = None
    notes: str = Field(default="", max_length=5000)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        return _strip_required(value, "Title")

    @field_validator("notes")
    @classmethod
    def validate_notes(cls, value: str) -> str:
        return _strip_optional_text(value, max_length=5000)

    @field_validator("due_at")
    @classmethod
    def validate_due_at(cls, value: datetime | None) -> datetime | None:
        return _as_utc(value)


class TaskUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=255)
    kind: TaskKind | None = None
    priority: Priority | None = None
    due_at: datetime | None = None
    completed: bool | None = None
    notes: str | None = Field(default=None, max_length=5000)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _strip_required(value, "Title")

    @field_validator("notes")
    @classmethod
    def validate_notes(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _strip_optional_text(value, max_length=5000)

    @field_validator("due_at")
    @classmethod
    def validate_due_at(cls, value: datetime | None) -> datetime | None:
        return _as_utc(value)

    @model_validator(mode="before")
    @classmethod
    def reject_nulls(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data
        for field_name in ("title", "kind", "priority", "completed", "notes"):
            if field_name in data and data[field_name] is None:
                raise ValueError(f"{field_name} cannot be null.")
        if "completed" in data:
            data["completed"] = _coerce_bool_or_error(data["completed"], "completed")
        return data

    @model_validator(mode="after")
    def validate_non_empty(self) -> TaskUpdateRequest:
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided.")
        return self


class ContactCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=255)
    role: str = Field(default="", max_length=255)
    email: str = Field(default="", max_length=255)
    phone: str = Field(default="", max_length=64)
    linkedin_url: str = Field(default="", max_length=2048)
    notes: str = Field(default="", max_length=5000)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        return _strip_required(value, "Name")

    @field_validator("role", "phone")
    @classmethod
    def validate_short_text(cls, value: str) -> str:
        return _strip_optional_text(value, max_length=255)

    @field_validator("notes")
    @classmethod
    def validate_notes(cls, value: str) -> str:
        return _strip_optional_text(value, max_length=5000)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        return _normalize_optional_email(value)

    @field_validator("linkedin_url")
    @classmethod
    def validate_linkedin_url(cls, value: str) -> str:
        cleaned = _normalize_optional_http_url(value)
        return cleaned or ""


class ContactUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=255)
    role: str | None = Field(default=None, max_length=255)
    email: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=64)
    linkedin_url: str | None = Field(default=None, max_length=2048)
    notes: str | None = Field(default=None, max_length=5000)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _strip_required(value, "Name")

    @field_validator("role", "phone")
    @classmethod
    def validate_short_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _strip_optional_text(value, max_length=255)

    @field_validator("notes")
    @classmethod
    def validate_notes(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _strip_optional_text(value, max_length=5000)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _normalize_optional_email(value)

    @field_validator("linkedin_url")
    @classmethod
    def validate_linkedin_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = _normalize_optional_http_url(value)
        return cleaned or ""

    @model_validator(mode="after")
    def validate_non_empty(self) -> ContactUpdateRequest:
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided.")
        return self


class BoardColumn(BaseModel):
    stage: str
    label: str
    count: int
    applications: list[ApplicationSummary]


class BoardResponse(BaseModel):
    columns: list[BoardColumn]
    total: int


class FunnelStageStat(BaseModel):
    stage: str
    label: str
    count: int
    reached_count: int
    conversion_from_previous_pct: float | None


class ApplicationAnalytics(BaseModel):
    total: int
    by_stage: dict[str, int]
    active_count: int
    archived_count: int
    offers_count: int
    rejections_count: int
    response_rate_pct: float
    interview_rate_pct: float
    offer_rate_pct: float
    average_days_to_first_response: float | None
    upcoming_tasks_count: int
    overdue_tasks_count: int
    funnel: list[FunnelStageStat]
    methodology: str
