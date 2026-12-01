import pytest

from app.modules.resumes.models import Resume
from app.modules.resumes.security import (
    ResumeAccessError,
    ensure_resume_owner,
)


def test_resume_owner_can_access_resume():
    from uuid import uuid4

    user_id = uuid4()

    resume = Resume(
        user_id=user_id,
        title="My Resume",
        content={"schemaVersion": 1, "sections": []},
    )

    result = ensure_resume_owner(resume, user_id)

    assert result is resume


def test_other_user_cannot_access_resume():
    from uuid import uuid4

    resume = Resume(
        user_id=uuid4(),
        title="Private Resume",
        content={"schemaVersion": 1, "sections": []},
    )

    with pytest.raises(ResumeAccessError):
        ensure_resume_owner(resume, uuid4())


def test_missing_resume_raises_access_error():
    from uuid import uuid4

    with pytest.raises(ResumeAccessError):
        ensure_resume_owner(None, uuid4())
