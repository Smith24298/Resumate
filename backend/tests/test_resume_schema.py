from datetime import UTC, datetime
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.modules.resumes.schemas import (
    ResumeCreate,
    ResumeResponse,
    ResumeUpdate,
)


@pytest.fixture
def valid_resume_content():
    return {
        "schemaVersion": 1,
        "sections": [
            {
                "id": "experience",
                "preset": "experience",
                "shape": "entries",
                "title": "Experience",
                "visible": True,
                "data": [],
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
