from uuid import UUID, uuid4

import pytest
from sqlalchemy import select

from app.modules.resumes.models import Resume

RESUMES_URL = "/api/v1/resumes"
PASSWORD = "StrongPassword123!"


def register_and_login(client, label: str) -> dict:
    email = f"{label}-{uuid4().hex}@example.com"
    registered = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": f"{label.title()} User",
            "email": email,
            "password": PASSWORD,
        },
    )
    assert registered.status_code == 201

    logged_in = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": PASSWORD},
    )
    assert logged_in.status_code == 200
    return logged_in.json()


def create_resume(client, title: str = "Software Engineer") -> dict:
    response = client.post(
        RESUMES_URL,
        json={
            "title": title,
            "content": {"summary": "Backend engineer", "skills": ["Python"]},
        },
    )
    assert response.status_code == 201
    return response.json()


def test_create_and_list_resume(client, db_session):
    user = register_and_login(client, "creator")

    created = create_resume(client)
    assert UUID(created["id"])
    assert created["title"] == "Software Engineer"
    assert created["content"] == {
        "summary": "Backend engineer",
        "skills": ["Python"],
        "experience": [],
        "education": [],
    }
    assert "created_at" in created
    assert "updated_at" in created

    stored = db_session.scalar(select(Resume).where(Resume.id == UUID(created["id"])))
    assert stored is not None
    assert stored.user_id == UUID(user["id"])

    listed = client.get(RESUMES_URL)
    assert listed.status_code == 200
    assert [item["id"] for item in listed.json()] == [created["id"]]


def test_get_update_and_delete_resume(client):
    register_and_login(client, "editor")
    created = create_resume(client)
    resume_url = f"{RESUMES_URL}/{created['id']}"

    fetched = client.get(resume_url)
    assert fetched.status_code == 200
    assert fetched.json()["title"] == created["title"]

    renamed = client.patch(resume_url, json={"title": "Senior Engineer"})
    assert renamed.status_code == 200
    assert renamed.json()["title"] == "Senior Engineer"
    assert renamed.json()["content"] == created["content"]

    content_updated = client.patch(
        resume_url,
        json={"content": {"summary": "Updated summary"}},
    )
    assert content_updated.status_code == 200
    assert content_updated.json()["content"] == {
        "summary": "Updated summary",
        "skills": [],
        "experience": [],
        "education": [],
    }
    assert content_updated.json()["title"] == "Senior Engineer"

    deleted = client.delete(resume_url)
    assert deleted.status_code == 204
    assert deleted.content == b""
    assert client.get(resume_url).status_code == 404
    assert client.get(RESUMES_URL).json() == []


def test_resume_list_is_scoped_to_owner(client, db_session):
    register_and_login(client, "first")
    first = create_resume(client, "First resume")

    client.cookies.clear()
    register_and_login(client, "second")

    assert client.get(RESUMES_URL).json() == []

    resume_url = f"{RESUMES_URL}/{first['id']}"
    assert client.get(resume_url).status_code == 404
    assert client.patch(resume_url, json={"title": "Stolen"}).status_code == 404
    assert client.delete(resume_url).status_code == 404
    assert (
        db_session.scalar(select(Resume).where(Resume.id == UUID(first["id"])))
        is not None
    )


def test_resume_routes_require_authentication(client):
    created = {"title": "No auth", "content": {}}

    assert client.get(RESUMES_URL).status_code == 401
    assert client.post(RESUMES_URL, json=created).status_code == 401
    assert client.get(f"{RESUMES_URL}/{uuid4()}").status_code == 401
    assert client.patch(f"{RESUMES_URL}/{uuid4()}", json=created).status_code == 401
    assert client.delete(f"{RESUMES_URL}/{uuid4()}").status_code == 401


@pytest.mark.parametrize(
    "payload",
    [
        {"title": "", "content": {}},
        {"title": "   ", "content": {}},
        {"title": "x" * 256, "content": {}},
        {"title": "Valid", "content": {"data": "x" * 100_001}},
    ],
)
def test_create_resume_rejects_invalid_payload(client, payload):
    register_and_login(client, "validator")

    response = client.post(RESUMES_URL, json=payload)

    assert response.status_code == 422


@pytest.mark.parametrize(
    "payload",
    [{}, {"title": None}, {"content": None}, {"title": "x" * 256}],
)
def test_update_resume_rejects_invalid_payload(client, payload):
    register_and_login(client, "patch-validator")
    created = create_resume(client)

    response = client.patch(f"{RESUMES_URL}/{created['id']}", json=payload)

    assert response.status_code == 422


def test_resume_rejects_invalid_id(client):
    register_and_login(client, "bad-id")

    response = client.get(f"{RESUMES_URL}/not-a-uuid")

    assert response.status_code == 422


def test_resume_mutations_require_same_origin(client):
    register_and_login(client, "origin")

    rejected = client.post(
        RESUMES_URL,
        json={"title": "Cross origin", "content": {}},
        headers={"Origin": "https://evil.example"},
    )
    assert rejected.status_code == 403

    accepted = client.post(
        RESUMES_URL,
        json={"title": "Same origin", "content": {}},
        headers={"Origin": "http://testserver"},
    )
    assert accepted.status_code == 201


def test_deleted_resume_is_removed_from_database(client, db_session):
    register_and_login(client, "deleter")
    created = create_resume(client)
    resume_id = UUID(created["id"])

    assert client.delete(f"{RESUMES_URL}/{created['id']}").status_code == 204
    assert db_session.scalar(select(Resume).where(Resume.id == resume_id)) is None
