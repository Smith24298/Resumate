import json
from datetime import datetime
from typing import Annotated, Any
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

ResumeTitle = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=255),
]

MAX_CONTENT_CHARS = 100_000


class ExperienceEntry(BaseModel):
    model_config = ConfigDict(extra="allow", str_strip_whitespace=True)

    company: str = ""
    role: str = ""
    start_date: str = ""
    end_date: str = ""
    description: str = ""


class EducationEntry(BaseModel):
    model_config = ConfigDict(extra="allow", str_strip_whitespace=True)

    school: str = ""
    degree: str = ""
    field_of_study: str = ""
    graduation_year: str = ""


class ResumeContent(BaseModel):
    """Canonical, backward-compatible shape for the resume JSONB document."""

    model_config = ConfigDict(extra="allow")

    summary: str = Field(default="", max_length=5_000)
    skills: list[str] = Field(default_factory=list)
    experience: list[ExperienceEntry] = Field(default_factory=list)
    education: list[EducationEntry] = Field(default_factory=list)

    @field_validator("skills", mode="before")
    @classmethod
    def coerce_skills(cls, value: Any) -> Any:
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        return value

    @field_validator("experience", "education", mode="before")
    @classmethod
    def coerce_entries(cls, value: Any) -> Any:
        if isinstance(value, dict):
            return [value]
        return value


def normalize_content(content: dict[str, Any]) -> dict[str, Any]:
    """Normalize legacy or partial content into the canonical shape."""

    return ResumeContent.model_validate(content).model_dump()


def _validate_content_size(content: dict[str, Any] | None) -> None:
    if content is None:
        return
    if len(json.dumps(content, ensure_ascii=False)) > MAX_CONTENT_CHARS:
        raise ValueError("Resume content is too large")


class ResumeCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: ResumeTitle
    content: dict[str, Any] = Field(default_factory=dict)

    @field_validator("content")
    @classmethod
    def normalize(cls, value: dict[str, Any]) -> dict[str, Any]:
        return normalize_content(value)

    @model_validator(mode="after")
    def validate_content(self) -> "ResumeCreate":
        _validate_content_size(self.content)
        return self


class ResumeUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: ResumeTitle | None = None
    content: dict[str, Any] | None = None

    @model_validator(mode="before")
    @classmethod
    def require_changes(cls, value: Any) -> Any:
        if isinstance(value, dict) and not value:
            raise ValueError("At least one field is required")
        return value

    @field_validator("content")
    @classmethod
    def normalize(cls, value: dict[str, Any] | None) -> dict[str, Any] | None:
        if value is None:
            return None
        return normalize_content(value)

    @model_validator(mode="after")
    def validate_optional_fields(self) -> "ResumeUpdate":
        fields_set = self.model_fields_set
        if "title" in fields_set and self.title is None:
            raise ValueError("title may not be null")
        if "content" in fields_set and self.content is None:
            raise ValueError("content may not be null")
        _validate_content_size(self.content)
        return self


class ResumeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    content: dict[str, Any]
    created_at: datetime
    updated_at: datetime
