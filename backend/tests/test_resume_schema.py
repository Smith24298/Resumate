from datetime import UTC, datetime
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.modules.resumes.schemas import (
    MAX_RESUME_CONTENT_BYTES,
    ResumeCreate,
    ResumeExportRequest,
    ResumeResponse,
    ResumeUpdate,
)


@pytest.fixture
def valid_resume_content():
    return {
        "schemaVersion": 1,
        "meta": {"title": "My Resume"},
        "template": {
            "id": "professional",
            "options": {"fontSize": 10, "margin": "normal", "accent": "#176F62"},
        },
        "sections": [
            {
                "id": "experience",
                "preset": "experience",
                "shape": "entries",
                "title": "Experience",
                "visible": True,
                "data": {"items": []},
            }
        ],
    }


# --------------------------------------------------
# ResumeCreate tests
# --------------------------------------------------


def test_resume_create_success(valid_resume_content):
    resume = ResumeCreate(
        title="My Resume",
        content=valid_resume_content,
    )

    assert resume.title == "My Resume"
    assert resume.content == valid_resume_content


def test_resume_create_strips_title(valid_resume_content):
    resume = ResumeCreate(
        title="  My Resume  ",
        content=valid_resume_content,
    )

    assert resume.title == "My Resume"


@pytest.mark.parametrize(
    "title",
    ["", "   ", "\t"],
)
def test_resume_create_rejects_empty_title(title, valid_resume_content):
    with pytest.raises(ValidationError):
        ResumeCreate(
            title=title,
            content=valid_resume_content,
        )


def test_resume_create_rejects_empty_content():
    with pytest.raises(ValidationError):
        ResumeCreate(
            title="My Resume",
            content={},
        )


def test_resume_create_rejects_invalid_json_values():
    content = {
        "schemaVersion": 1,
        "score": float("nan"),
    }

    with pytest.raises(ValidationError):
        ResumeCreate(
            title="My Resume",
            content=content,
        )


def test_resume_create_rejects_array_as_root():
    with pytest.raises(ValidationError):
        ResumeCreate.model_validate(
            {
                "title": "My Resume",
                "content": [],
            }
        )


# --------------------------------------------------
# ResumeUpdate tests
# --------------------------------------------------


def test_resume_update_title_only():
    update = ResumeUpdate(title="Updated Resume")

    assert update.title == "Updated Resume"
    assert update.content is None


def test_resume_update_content_only(valid_resume_content):
    update = ResumeUpdate(content=valid_resume_content)

    assert update.content == valid_resume_content
    assert update.title is None


def test_resume_update_rejects_empty_payload():
    with pytest.raises(ValidationError):
        ResumeUpdate()


def test_resume_update_rejects_null_title():
    with pytest.raises(ValidationError):
        ResumeUpdate(title=None)


def test_resume_update_rejects_null_content():
    with pytest.raises(ValidationError):
        ResumeUpdate(content=None)


def test_resume_update_rejects_empty_content():
    with pytest.raises(ValidationError):
        ResumeUpdate(content={})


# --------------------------------------------------
# ResumeResponse tests
# --------------------------------------------------


def test_resume_response_from_attributes(valid_resume_content):
    resume_id = uuid4()
    user_id = uuid4()
    now = datetime.now(UTC)

    class ResumeObject:
        pass

    resume = ResumeObject()
    resume.id = resume_id
    resume.user_id = user_id
    resume.title = "My Resume"
    resume.content = valid_resume_content
    resume.created_at = now
    resume.updated_at = now

    response = ResumeResponse.model_validate(resume)

    assert response.id == resume_id
    assert response.user_id == user_id
    assert response.title == "My Resume"
    assert response.content == valid_resume_content
    assert response.created_at == now
    assert response.updated_at == now


# --------------------------------------------------
# Canonical document validation
# --------------------------------------------------


def test_resume_create_rejects_document_without_meta(valid_resume_content):
    content = dict(valid_resume_content)
    content.pop("meta")

    with pytest.raises(ValidationError, match="canonical resume schema"):
        ResumeCreate(title="My Resume", content=content)


def test_resume_create_rejects_invalid_section_shape(valid_resume_content):
    content = {
        **valid_resume_content,
        "sections": [
            {
                "id": "experience",
                "preset": "experience",
                "shape": "entries",
                "title": "Experience",
                "visible": True,
                # Entries must nest their items; a bare list must not be stored.
                "data": [],
            }
        ],
    }

    with pytest.raises(ValidationError, match="canonical resume schema"):
        ResumeCreate(title="My Resume", content=content)


def test_resume_create_rejects_unsupported_section_type(valid_resume_content):
    content = {
        **valid_resume_content,
        "sections": [
            {
                "id": "custom",
                "preset": "custom",
                "shape": "script",
                "title": "Custom",
                "visible": True,
                "data": {},
            }
        ],
    }

    with pytest.raises(ValidationError, match="canonical resume schema"):
        ResumeCreate(title="My Resume", content=content)


def test_resume_create_rejects_unsafe_rich_text_link(valid_resume_content):
    content = {
        **valid_resume_content,
        "sections": [
            {
                "id": "summary",
                "preset": "summary",
                "shape": "richtext",
                "title": "Summary",
                "visible": True,
                "data": {
                    "body": {
                        "type": "doc",
                        "content": [
                            {
                                "type": "paragraph",
                                "content": [
                                    {
                                        "type": "text",
                                        "text": "click",
                                        "marks": [
                                            {
                                                "type": "link",
                                                "attrs": {
                                                    "href": "javascript:alert(1)"
                                                },
                                            }
                                        ],
                                    }
                                ],
                            }
                        ],
                    }
                },
            }
        ],
    }

    with pytest.raises(ValidationError, match="canonical resume schema"):
        ResumeCreate(title="My Resume", content=content)


def test_resume_create_preserves_empty_strings_nulls_and_extra_keys(
    valid_resume_content,
):
    content = {
        **valid_resume_content,
        "sections": [
            {
                "id": "summary",
                "preset": "summary",
                "shape": "richtext",
                "title": "Summary",
                "visible": True,
                "extraSectionKey": "kept",
                "data": {
                    "body": {
                        "type": "doc",
                        "content": [
                            {
                                "type": "paragraph",
                                "content": [{"type": "text", "text": "Hello"}],
                            }
                        ],
                    },
                    "extraDataKey": None,
                },
            }
        ],
        "customRootKey": "",
    }

    resume = ResumeCreate(title="My Resume", content=content)

    # Validation must never silently normalise away empty strings, nulls, or
    # forward-compatible extension keys.
    assert resume.content == content


def test_resume_create_rejects_oversized_content(valid_resume_content):
    content = {
        **valid_resume_content,
        "meta": {"title": "x" * MAX_RESUME_CONTENT_BYTES},
    }

    with pytest.raises(ValidationError, match="no larger than"):
        ResumeCreate(title="My Resume", content=content)


def test_resume_update_validates_content(valid_resume_content):
    with pytest.raises(ValidationError, match="canonical resume schema"):
        ResumeUpdate(content={"schemaVersion": 1})


def test_resume_export_request_validates_content(valid_resume_content):
    valid = ResumeExportRequest(
        title="Export",
        content=valid_resume_content,
    )

    assert valid.content == valid_resume_content

    with pytest.raises(ValidationError, match="canonical resume schema"):
        ResumeExportRequest(title="Export", content={"schemaVersion": 1})
