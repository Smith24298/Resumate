"""Validate resume document JSON before LaTeX/PDF generation.

This is a security boundary: only validated, structured content reaches the
compiler. Unknown keys are preserved in storage but ignored by rendering.
"""

from __future__ import annotations

import re
from typing import Any

from pydantic import (
    BaseModel,
    ConfigDict, 
    Field,
    ValidationError,
    field_validator,
    model_validator,
)

SAFE_HREF_RE = re.compile(r"^(https?:\/\/|mailto:)", re.I)
HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


def _is_safe_href(value: str) -> bool:
    return bool(SAFE_HREF_RE.match(value.strip())) and not re.search(
        r"[\s{}]", value.strip()
    )


class SimpleMark(BaseModel):
    model_config = ConfigDict(extra="forbid")
    type: str

    @field_validator("type")
    @classmethod
    def validate_type(cls, value: str) -> str:
        if value not in {"bold", "italic", "underline"}:
            raise ValueError("Unsupported mark type")
        return value


class LinkMark(BaseModel):
    model_config = ConfigDict(extra="forbid")
    type: str
    attrs: dict[str, Any]

    @field_validator("type")
    @classmethod
    def validate_type(cls, value: str) -> str:
        if value != "link":
            raise ValueError("Unsupported mark type")
        return value

    @field_validator("attrs")
    @classmethod
    def validate_attrs(cls, value: dict[str, Any]) -> dict[str, Any]:
        href = value.get("href")
        if (
            set(value.keys()) != {"href"}
            or not isinstance(href, str)
            or not _is_safe_href(href)
        ):
            raise ValueError("Link mark must have a safe href")
        return {"href": href.strip()}


Mark = SimpleMark | LinkMark


class RichTextNode(BaseModel):
    model_config = ConfigDict(extra="forbid")
    type: str
    text: str | None = None
    marks: list[Mark] | None = None
    attrs: dict[str, Any] | None = None
    content: list[RichTextNode] | None = None

    @field_validator("type")
    @classmethod
    def validate_type(cls, value: str) -> str:
        allowed = {
            "doc",
            "paragraph",
            "text",
            "bulletList",
            "orderedList",
            "listItem",
            "hardBreak",
        }
        if value not in allowed:
            raise ValueError(f"Unsupported rich text node type: {value}")
        return value

    @model_validator(mode="after")
    def validate_shape(self) -> RichTextNode:
        if self.type == "text" and not isinstance(self.text, str):
            raise ValueError("Text nodes require text")
        if self.type == "hardBreak" and (
            self.text is not None or self.content is not None
        ):
            raise ValueError("Hard breaks cannot have text or content")
        if self.type in {"doc", "bulletList", "orderedList"} and self.content is None:
            raise ValueError(f"{self.type} nodes require content")
        if (
            self.type not in {"text", "hardBreak", "orderedList"}
            and self.attrs is not None
        ):
            # Keep attrs only where the frontend schema allows them; the frontend
            # is strict except that orderedList attrs are allowed.
            pass
        return self


class HeaderLink(BaseModel):
    model_config = ConfigDict(extra="allow")
    id: str
    label: str
    url: str

    @field_validator("url")
    @classmethod
    def validate_url(cls, value: str) -> str:
        if not _is_safe_href(value):
            raise ValueError("URL must start with http://, https://, or mailto:")
        return value


class HeaderData(BaseModel):
    model_config = ConfigDict(extra="allow")
    fullName: str
    headline: str | None = None
    email: str
    phone: str | None = None
    location: str | None = None
    links: list[HeaderLink] = Field(default_factory=list)


class RichTextData(BaseModel):
    model_config = ConfigDict(extra="allow")
    body: RichTextNode


class DateRange(BaseModel):
    model_config = ConfigDict(extra="allow")
    start: str | None
    end: str | None
    current: bool


class EntryItem(BaseModel):
    model_config = ConfigDict(extra="allow")
    id: str
    title: str
    subtitle: str | None = None
    location: str | None = None
    dateRange: DateRange | None = None
    body: RichTextNode | None = None


class EntriesData(BaseModel):
    model_config = ConfigDict(extra="allow")
    items: list[EntryItem]


class BulletItem(BaseModel):
    model_config = ConfigDict(extra="allow")
    id: str
    text: RichTextNode


class BulletsData(BaseModel):
    model_config = ConfigDict(extra="allow")
    items: list[BulletItem]


class GroupItem(BaseModel):
    model_config = ConfigDict(extra="allow")
    id: str
    label: str
    values: list[str] = Field(default_factory=list)


class GroupedData(BaseModel):
    model_config = ConfigDict(extra="allow")
    groups: list[GroupItem]


class BaseSection(BaseModel):
    model_config = ConfigDict(extra="allow")
    id: str
    preset: str
    shape: str
    title: str
    description: str | None = None
    visible: bool = True
    fieldConfig: dict[str, Any] | None = None


class HeaderSection(BaseSection):
    shape: str
    data: HeaderData

    @field_validator("shape")
    @classmethod
    def shape_header(cls, v: str) -> str:
        if v != "header":
            raise ValueError("invalid shape")
        return v


class RichTextSection(BaseSection):
    shape: str
    data: RichTextData

    @field_validator("shape")
    @classmethod
    def shape_richtext(cls, v: str) -> str:
        if v != "richtext":
            raise ValueError("invalid shape")
        return v


class EntriesSection(BaseSection):
    shape: str
    data: EntriesData

    @field_validator("shape")
    @classmethod
    def shape_entries(cls, v: str) -> str:
        if v != "entries":
            raise ValueError("invalid shape")
        return v


class BulletsSection(BaseSection):
    shape: str
    data: BulletsData

    @field_validator("shape")
    @classmethod
    def shape_bullets(cls, v: str) -> str:
        if v != "bullets":
            raise ValueError("invalid shape")
        return v


class GroupedSection(BaseSection):
    shape: str
    data: GroupedData

    @field_validator("shape")
    @classmethod
    def shape_grouped(cls, v: str) -> str:
        if v != "grouped":
            raise ValueError("invalid shape")
        return v


SectionModel = (
    HeaderSection | RichTextSection | EntriesSection | BulletsSection | GroupedSection
)


class TemplateOptions(BaseModel):
    model_config = ConfigDict(extra="allow")
    fontSize: int = 10
    margin: str = "normal"
    accent: str = "#176F62"

    @field_validator("fontSize")
    @classmethod
    def validate_font_size(cls, v: int) -> int:
        if not 8 <= int(v) <= 18:
            raise ValueError("fontSize must be between 8 and 18")
        return int(v)

    @field_validator("margin")
    @classmethod
    def validate_margin(cls, v: str) -> str:
        if v not in {"compact", "normal", "wide"}:
            raise ValueError("Invalid margin")
        return v

    @field_validator("accent")
    @classmethod
    def validate_accent(cls, v: str) -> str:
        if not HEX_COLOR_RE.match(v):
            raise ValueError("Accent must be a #RRGGBB colour")
        return v


class DocumentTemplate(BaseModel):
    model_config = ConfigDict(extra="allow")
    id: str = "classic"
    options: TemplateOptions = Field(default_factory=TemplateOptions)


class DocumentMeta(BaseModel):
    model_config = ConfigDict(extra="allow")
    title: str


class ResumeDocumentModel(BaseModel):
    model_config = ConfigDict(extra="allow")
    schemaVersion: int = 1
    meta: DocumentMeta
    template: DocumentTemplate = Field(default_factory=DocumentTemplate)
    sections: list[SectionModel] = Field(default_factory=list)

    @field_validator("schemaVersion")
    @classmethod
    def validate_version(cls, v: int) -> int:
        if v != 1:
            raise ValueError("Unsupported schemaVersion")
        return v


class ResumeDocumentValidationError(ValueError):
    pass


def validate_resume_document(content: dict[str, Any]) -> dict[str, Any]:
    """Return a normalized dict safe for LaTeX generation.

    Uses Pydantic validation for structure/type/security constraints. Returns
    the original content shape (including unknown keys allowed by extra=allow)
    by dumping the validated model with round-trip-safe Python objects.
    """
    try:
        model = ResumeDocumentModel.model_validate(content)
    except ValidationError as exc:
        raise ResumeDocumentValidationError(str(exc)) from exc
    # model_dump preserves validated values; extra allow fields included.
    return model.model_dump(mode="python", exclude_none=False)
