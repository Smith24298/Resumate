from uuid import uuid4

import pytest

from app.modules.resumes.models import Resume
from app.modules.resumes.schemas import ResumeCreate, ResumeUpdate
from app.modules.resumes.security import ResumeAccessError
from app.modules.resumes.services import (
    create_resume,
    delete_resume,
    get_resume,
    get_user_resumes,
    update_resume,
)
from app.modules.users.models import User


@pytest.fixture
def test_user(db_session):
    user = User(
        email=f"{uuid4().hex}@example.com",
        full_name="Resume Test User",
        hashed_password="test-password-hash",
    )

    db_session.add(user)
    db_session.flush()

    return user


@pytest.fixture
def resume_content():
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


@pytest.fixture
def created_resume(db_session, test_user, resume_content):
    payload = ResumeCreate(
        title="My Resume",
        content=resume_content,
    )

    return create_resume(db_session, test_user.id, payload)


# --------------------------------------------------
# CREATE
# --------------------------------------------------


def test_create_resume_success(
    db_session,
    test_user,
    resume_content,
):
    payload = ResumeCreate(
        title="My Resume",
        content=resume_content,
    )

    resume = create_resume(db_session, test_user.id, payload)

    assert resume.id is not None
    assert resume.user_id == test_user.id
    assert resume.title == "My Resume"
    assert resume.content == resume_content


def test_create_resume_persists_in_database(
    db_session,
    test_user,
    resume_content,
):
    payload = ResumeCreate(
        title="Persistent Resume",
        content=resume_content,
    )

    resume = create_resume(db_session, test_user.id, payload)

    stored_resume = db_session.get(Resume, resume.id)

    assert stored_resume is not None
    assert stored_resume.title == "Persistent Resume"


# --------------------------------------------------
# READ
# --------------------------------------------------


def test_get_resume_success(created_resume, test_user, db_session):
    resume = get_resume(
        db_session,
        created_resume.id,
        test_user.id,
    )

    assert resume.id == created_resume.id


def test_get_user_resumes_returns_only_owned_resumes(
    db_session,
    test_user,
    resume_content,
):
    other_user = User(
        email=f"{uuid4().hex}@example.com",
        full_name="Another User",
        hashed_password="test-password-hash",
    )

    db_session.add(other_user)
    db_session.flush()

    create_resume(
        db_session,
        test_user.id,
        ResumeCreate(title="My Resume", content=resume_content),
    )

    create_resume(
        db_session,
        other_user.id,
        ResumeCreate(title="Other Resume", content=resume_content),
    )

    resumes = get_user_resumes(db_session, test_user.id)

    assert len(resumes) == 1
    assert resumes[0].user_id == test_user.id


def test_get_nonexistent_resume_raises_error(db_session, test_user):
    with pytest.raises(ResumeAccessError):
        get_resume(db_session, uuid4(), test_user.id)


def test_get_other_users_resume_raises_error(
    db_session,
    created_resume,
):
    with pytest.raises(ResumeAccessError):
        get_resume(
            db_session,
            created_resume.id,
            uuid4(),
        )


# --------------------------------------------------
# UPDATE
# --------------------------------------------------


def test_update_resume_title_only(
    db_session,
    test_user,
    created_resume,
):
    updated = update_resume(
        db_session,
        created_resume.id,
        test_user.id,
        ResumeUpdate(title="Updated Title"),
    )

    assert updated.title == "Updated Title"
    assert updated.content == created_resume.content


def test_update_resume_content_only(
    db_session,
    test_user,
    created_resume,
):
    new_content = {
        "schemaVersion": 1,
        "meta": {"title": "My Resume"},
        "sections": [],
    }

    updated = update_resume(
        db_session,
        created_resume.id,
        test_user.id,
        ResumeUpdate(content=new_content),
    )

    assert updated.content == new_content
    assert updated.title == "My Resume"


def test_update_resume_rejects_other_user(
    db_session,
    created_resume,
):
    with pytest.raises(ResumeAccessError):
        update_resume(
            db_session,
            created_resume.id,
            uuid4(),
            ResumeUpdate(title="Unauthorized"),
        )

    db_session.refresh(created_resume)
    assert created_resume.title == "My Resume"


# --------------------------------------------------
# DELETE
# --------------------------------------------------


def test_delete_resume_success(
    db_session,
    test_user,
    created_resume,
):
    resume_id = created_resume.id

    delete_resume(
        db_session,
        resume_id,
        test_user.id,
    )

    assert db_session.get(Resume, resume_id) is None


def test_delete_resume_rejects_other_user(
    db_session,
    created_resume,
):
    with pytest.raises(ResumeAccessError):
        delete_resume(
            db_session,
            created_resume.id,
            uuid4(),
        )

    assert db_session.get(Resume, created_resume.id) is not None


def test_delete_nonexistent_resume_raises_error(
    db_session,
    test_user,
):
    with pytest.raises(ResumeAccessError):
        delete_resume(
            db_session,
            uuid4(),
            test_user.id,
        )
