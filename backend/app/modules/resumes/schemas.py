import json
from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)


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

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: dict[str, Any]) -> dict[str, Any]:
        if not value:
            raise ValueError("Content cannot be empty.")

        try:
            json.dumps(value, allow_nan=False)
        except (TypeError, ValueError):
            raise ValueError("Content must contain valid JSON data.")

        return value


class ResumeCreate(ResumeBase):
    """Schema for creating a resume."""

    pass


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

        if not value:
            raise ValueError("Content cannot be empty.")

        try:
            json.dumps(value, allow_nan=False)
        except (TypeError, ValueError):
            raise ValueError("Content must contain valid JSON data.")

        return value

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
        if not value:
            raise ValueError("Content cannot be empty.")
        try:
            json.dumps(value, allow_nan=False)
        except (TypeError, ValueError):
            raise ValueError("Content must contain valid JSON data.")
        return value

    @model_validator(mode="after")
    def validate_payload(self):
        if (
            self.model_fields_set
            and "content" in self.model_fields_set
            and self.content is None
        ):
            raise ValueError("Content cannot be null.")
        if (
            self.model_fields_set
            and "title" in self.model_fields_set
            and self.title is None
        ):
            raise ValueError("Title cannot be null.")
        return self
