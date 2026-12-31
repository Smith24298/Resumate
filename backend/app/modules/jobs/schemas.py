"""Request and response schemas for the job intelligence module."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.core.security.tokens import normalize_http_url
from app.modules.jobs.models import WorkArrangement

SCORE_DISCLAIMER = (
    "Explainable keyword and evidence alignment score based on resume text "
    "— not a probability of interview or hiring."
)


def _clean_optional_text(value: str | None, *, max_length: int) -> str | None:
    if value is None:
        return None
    return value.strip()[:max_length] or None


def _clean_text(value: str, *, max_length: int) -> str:
    return value.strip()[:max_length]


class JobCreateRequest(BaseModel):
    """Create a saved job posting. Title and several metadata fields are optional."""

    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, max_length=255)
    company: str = Field(default="", max_length=255)
    location: str = Field(default="", max_length=255)
    work_arrangement: WorkArrangement | None = None
    employment_type: str = Field(default="", max_length=64)
    source_url: str | None = Field(default=None, max_length=2048)
    description: str = Field(min_length=20, max_length=50000)
    raw_notes: str = Field(default="", max_length=10000)

    @field_validator("title", mode="before")
    @classmethod
    def validate_title(cls, value: str | None) -> str | None:
        return _clean_optional_text(value, max_length=255)

    @field_validator("company", "location")
    @classmethod
    def validate_short_text(cls, value: str) -> str:
        return _clean_text(value, max_length=255)

    @field_validator("employment_type")
    @classmethod
    def validate_employment_type(cls, value: str) -> str:
        return _clean_text(value, max_length=64)

    @field_validator("raw_notes")
    @classmethod
    def validate_raw_notes(cls, value: str) -> str:
        return value.strip()

    @field_validator("description", mode="before")
    @classmethod
    def strip_description(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip()
        return value

    @field_validator("source_url")
    @classmethod
    def validate_source_url(cls, value: str | None) -> str | None:
        try:
            return normalize_http_url(value)
        except ValueError as exc:
            raise ValueError(str(exc)) from exc


class JobUpdateRequest(BaseModel):
    """Partial update of an owned job posting."""

    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, max_length=255)
    company: str | None = Field(default=None, max_length=255)
    location: str | None = Field(default=None, max_length=255)
    work_arrangement: WorkArrangement | None = None
    employment_type: str | None = Field(default=None, max_length=64)
    source_url: str | None = Field(default=None, max_length=2048)
    description: str | None = Field(default=None, min_length=20, max_length=50000)
    raw_notes: str | None = Field(default=None, max_length=10000)
    is_archived: bool | None = None

    @field_validator("title", mode="before")
    @classmethod
    def validate_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Title cannot be empty or whitespace.")
        return cleaned[:255]

    @field_validator("company", "location")
    @classmethod
    def validate_short_text(cls, value: str | None) -> str | None:
        return _clean_optional_text(value, max_length=255)

    @field_validator("employment_type")
    @classmethod
    def validate_employment_type(cls, value: str | None) -> str | None:
        return _clean_optional_text(value, max_length=64)

    @field_validator("raw_notes")
    @classmethod
    def validate_raw_notes(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return value.strip()

    @field_validator("description", mode="before")
    @classmethod
    def strip_description(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip()
        return value

    @field_validator("source_url")
    @classmethod
    def validate_source_url(cls, value: str | None) -> str | None:
        try:
            return normalize_http_url(value)
        except ValueError as exc:
            raise ValueError(str(exc)) from exc

    @model_validator(mode="after")
    def validate_update(self) -> JobUpdateRequest:
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided.")
        if "title" in self.model_fields_set and self.title is None:
            raise ValueError("Title cannot be null.")
        if "description" in self.model_fields_set and self.description is None:
            raise ValueError("Description cannot be null.")
        return self


class JobPostingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    title: str
    company: str
    location: str
    work_arrangement: str
    employment_type: str
    seniority: str
    source_url: str | None
    description: str
    raw_notes: str
    is_archived: bool
    has_analysis: bool
    created_at: datetime
    updated_at: datetime


class JobAnalysisResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    job_id: UUID
    required_skills: list[str]
    preferred_skills: list[str]
    keywords: list[str]
    responsibilities: list[str]
    qualifications: list[str]
    min_years_experience: float | None
    education_requirement: str
    seniority: str
    work_arrangement: str
    employment_type: str
    summary: str
    extraction_method: str
    llm_provider: str | None
    warnings: list[str]
    stale: bool
    created_at: datetime
    updated_at: datetime


class JobAnalysisPreviewResponse(BaseModel):
    """Stateless analysis preview (no persisted analysis id or job id)."""

    required_skills: list[str]
    preferred_skills: list[str]
    keywords: list[str]
    responsibilities: list[str]
    qualifications: list[str]
    min_years_experience: float | None
    education_requirement: str
    seniority: str
    work_arrangement: str
    employment_type: str
    summary: str
    extraction_method: str
    llm_provider: str | None
    warnings: list[str]


class JobAnalyzePreviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    description: str = Field(min_length=20, max_length=50000)
    use_llm: bool = False

    @field_validator("description", mode="before")
    @classmethod
    def strip_description(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip()
        return value


class AnalyzeJobRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    use_llm: bool = False


class LLMJobExtraction(BaseModel):
    """Grounded structured schema used for optional LLM job extraction."""

    required_skills: list[str] = Field(default_factory=list)
    preferred_skills: list[str] = Field(default_factory=list)
    keywords: list[str] = Field(default_factory=list)
    summary: str = ""


class JobMatchRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    resume_id: UUID


class JobMatchEvidence(BaseModel):
    term: str
    kind: str
    section_title: str
    section_id: str | None
    snippet: str


class ScoreComponent(BaseModel):
    name: str
    weight: float
    raw_score: float
    weighted_points: float
    explanation: str


class JobMatchResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    job_id: UUID
    resume_id: UUID
    resume_title: str
    score: float
    skill_score: float
    keyword_score: float
    experience_score: float
    section_score: float
    matched_required_skills: list[str]
    missing_required_skills: list[str]
    matched_preferred_skills: list[str]
    missing_preferred_skills: list[str]
    matched_keywords: list[str]
    missing_keywords: list[str]
    evidence: list[JobMatchEvidence]
    recommendations: list[str]
    score_breakdown: list[ScoreComponent]
    score_label: str
    score_disclaimer: str
    stale: bool
    created_at: datetime
    updated_at: datetime
