"""Hardening tests for Milestone 1 Resume Studio.

Covers search/sort, atomic duplication with cross-user isolation, upload magic-byte
validation, import list/cancel, and initial version creation on create/import/duplicate.
"""

from __future__ import annotations

import io
import zipfile
from uuid import UUID, uuid4

RESUMES_URL = "/api/v1/resumes/"
IMPORTS_URL = "/api/v1/resumes/imports"


def valid_content():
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


def register_user(client, email=None):
    email = email or f"{uuid4().hex}@example.com"
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Resume Test User",
            "email": email,
            "password": "StrongPassword123!",
        },
    )
    assert response.status_code == 201
    return response


def create_resume(client, title="My Resume"):
    return client.post(
        RESUMES_URL,
        json={"title": title, "content": valid_content()},
    )


def version_list(client, resume_id):
    return client.get(f"{RESUMES_URL}{resume_id}/versions")


# --------------------------------------------------
# SEARCH / SORT
# --------------------------------------------------


def test_search_resumes_by_title(client):
    register_user(client)
    create_resume(client, "Alpha Engineer Resume")
    create_resume(client, "Beta Designer CV")
    create_resume(client, "Gamma Manager Resume")

    response = client.get(RESUMES_URL, params={"q": "Engineer"})
    assert response.status_code == 200
    titles = {item["title"] for item in response.json()}
    assert titles == {"Alpha Engineer Resume"}


def test_search_resumes_is_case_insensitive(client):
    register_user(client)
    create_resume(client, "Senior RESUME")
    response = client.get(RESUMES_URL, params={"q": "senior resume"})
    assert response.status_code == 200
    assert len(response.json()) == 1


def test_search_resumes_escapes_like_wildcards(client):
    register_user(client)
    create_resume(client, "100% Resume")
    create_resume(client, "Plain Resume")

    response = client.get(RESUMES_URL, params={"q": "100%"})
    assert response.status_code == 200
    titles = {item["title"] for item in response.json()}
    assert titles == {"100% Resume"}


def test_sort_resumes_by_title_asc(client):
    register_user(client)
    create_resume(client, "Zebra Resume")
    create_resume(client, "Alpha Resume")
    create_resume(client, "Mono Resume")

    response = client.get(RESUMES_URL, params={"sort": "title_asc"})
    assert response.status_code == 200
    titles = [item["title"] for item in response.json()]
    assert titles == sorted(titles)


def test_sort_resumes_by_created_desc(client):
    register_user(client)
    create_resume(client, "First Resume")
    create_resume(client, "Second Resume")

    response = client.get(RESUMES_URL, params={"sort": "created_desc"})
    assert response.status_code == 200
    titles = [item["title"] for item in response.json()]
    assert titles == ["Second Resume", "First Resume"]


# --------------------------------------------------
# DUPLICATE
# --------------------------------------------------


def test_duplicate_resume_creates_copy_and_initial_version(client):
    register_user(client)
    created = create_resume(client, "Original Resume")
    assert created.status_code == 201
    resume_id = created.json()["id"]

    response = client.post(f"{RESUMES_URL}{resume_id}/duplicate")
    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "Original Resume (copy)"
    assert data["id"] != resume_id
    UUID(data["id"])
    UUID(data["user_id"])

    versions = version_list(client, data["id"])
    assert versions.status_code == 200
    version_payload = versions.json()
    assert len(version_payload) == 1
    assert version_payload[0]["version_number"] == 1


def test_duplicate_resume_with_custom_title(client):
    register_user(client)
    created = create_resume(client, "Original Resume")
    resume_id = created.json()["id"]

    response = client.post(
        f"{RESUMES_URL}{resume_id}/duplicate",
        json={"title": "My Custom Copy"},
    )
    assert response.status_code == 201
    assert response.json()["title"] == "My Custom Copy"


def test_duplicate_resume_creates_unique_title_when_repeated(client):
    register_user(client)
    created = create_resume(client, "Original Resume")
    resume_id = created.json()["id"]

    first = client.post(f"{RESUMES_URL}{resume_id}/duplicate")
    second = client.post(f"{RESUMES_URL}{resume_id}/duplicate")
    assert first.status_code == 201
    assert second.status_code == 201
    assert first.json()["title"] == "Original Resume (copy)"
    assert second.json()["title"] == "Original Resume (copy) 2"


def test_duplicate_resume_cross_user_returns_404(client):
    register_user(client)
    created = create_resume(client, "Owner Resume")
    resume_id = created.json()["id"]

    # Switch to a different authenticated user on the same client.
    client.cookies.clear()
    register_user(client, email="other@example.com")

    response = client.post(f"{RESUMES_URL}{resume_id}/duplicate")
    assert response.status_code == 404


def test_duplicate_nonexistent_resume_returns_404(client):
    register_user(client)
    response = client.post(f"{RESUMES_URL}{uuid4()}/duplicate")
    assert response.status_code == 404


# --------------------------------------------------
# IMPORT MAGIC BYTES
# --------------------------------------------------


def _import_upload(client, filename, data, content_type):
    return client.post(
        IMPORTS_URL,
        files={"file": (filename, io.BytesIO(data), content_type)},
    )


def test_import_rejects_invalid_pdf_magic_bytes(client):
    register_user(client)
    response = _import_upload(client, "resume.pdf", b"not a pdf at all", "application/pdf")
    assert response.status_code == 415


def test_import_rejects_invalid_docx_magic_bytes(client):
    register_user(client)
    response = _import_upload(client, "resume.docx", b"not a zip", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
    assert response.status_code == 415


def test_import_rejects_docx_missing_word_parts(client):
    register_user(client)
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("[Content_Types].xml", "<?xml version='1.0'?><Types/>")
        # Deliberately omit word/document.xml so it is not a real Word document.
    response = _import_upload(
        client,
        "resume.docx",
        buffer.getvalue(),
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )
    assert response.status_code == 415


def test_import_rejects_empty_file(client):
    register_user(client)
    response = _import_upload(client, "resume.pdf", b"", "application/pdf")
    assert response.status_code == 400


def test_import_rejects_unsupported_extension(client):
    register_user(client)
    response = _import_upload(client, "resume.txt", b"%PDF-1.4 fake", "text/plain")
    assert response.status_code == 415


def test_import_rejects_oversized_file(client, monkeypatch):
    register_user(client)
    monkeypatch.setattr(
        "app.modules.resumes.resume_import.service.settings.RESUME_IMPORT_MAX_BYTES",
        1,
    )
    response = _import_upload(client, "resume.pdf", b"%PDF-1.4 fake", "application/pdf")
    assert response.status_code == 413


# --------------------------------------------------
# IMPORTS LIST / CANCEL
# --------------------------------------------------


def test_list_imports_returns_empty_for_new_user(client):
    register_user(client)
    response = client.get(IMPORTS_URL)
    assert response.status_code == 200
    assert response.json() == []


def test_list_imports_status_filter(client, monkeypatch):
    from app.modules.resumes.resume_import import service as import_service

    register_user(client)

    fake_payload = {
        "meta": {"identifier": "resume-parser", "modelVersion": "1.0"},
        "data": {
            "name": {"raw": "Jane Doe"},
            "emails": ["jane@example.com"],
            "workExperience": [],
            "education": [],
            "skills": [],
        },
    }

    class FakeClient:
        async def parse_resume(self, file_bytes, filename, content_type=None):
            return fake_payload

    async def fake_create(db, *, user_id, file, client=None):
        return await import_service.create_resume_import(db, user_id=user_id, file=file, client=FakeClient())

    monkeypatch.setattr("app.modules.resumes.routes.create_resume_import", fake_create)

    created = _import_upload(client, "resume.pdf", b"%PDF-1.4 fake", "application/pdf")
    assert created.status_code == 201

    all_imports = client.get(IMPORTS_URL)
    assert all_imports.status_code == 200
    assert len(all_imports.json()) == 1

    pending = client.get(IMPORTS_URL, params={"status": "review_pending"})
    assert pending.status_code == 200
    assert len(pending.json()) == 1

    confirmed = client.get(IMPORTS_URL, params={"status": "confirmed"})
    assert confirmed.status_code == 200
    assert confirmed.json() == []


def _import_and_cancel(client, monkeypatch):
    from app.modules.resumes.resume_import import service as import_service

    register_user(client)

    fake_payload = {
        "meta": {"identifier": "resume-parser", "modelVersion": "1.0"},
        "data": {"name": {"raw": "Jane Doe"}, "emails": [], "workExperience": [], "education": [], "skills": []},
    }

    class FakeClient:
        async def parse_resume(self, file_bytes, filename, content_type=None):
            return fake_payload

    async def fake_create(db, *, user_id, file, client=None):
        return await import_service.create_resume_import(db, user_id=user_id, file=file, client=FakeClient())

    monkeypatch.setattr("app.modules.resumes.routes.create_resume_import", fake_create)

    created = _import_upload(client, "resume.pdf", b"%PDF-1.4 fake", "application/pdf")
    assert created.status_code == 201
    return created.json()["import_id"]


def test_cancel_pending_import(client, monkeypatch):
    import_id = _import_and_cancel(client, monkeypatch)

    cancelled = client.post(f"{IMPORTS_URL}/{import_id}/cancel")
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"

    # Cancelling an already-cancelled import is idempotent.
    again = client.post(f"{IMPORTS_URL}/{import_id}/cancel")
    assert again.status_code == 200
    assert again.json()["status"] == "cancelled"


def test_cancel_confirmed_import_returns_409(client, monkeypatch):
    import_id = _import_and_cancel(client, monkeypatch)

    confirmed = client.post(f"{IMPORTS_URL}/{import_id}/confirm")
    assert confirmed.status_code == 201

    cancelled = client.post(f"{IMPORTS_URL}/{import_id}/cancel")
    assert cancelled.status_code == 409


def test_cancel_nonexistent_import_returns_404(client):
    register_user(client)
    response = client.post(f"{IMPORTS_URL}/{uuid4()}/cancel")
    assert response.status_code == 404


def test_cancel_cross_user_import_returns_404(client, monkeypatch):
    # User A creates and owns an import.
    import_id = _import_and_cancel(client, monkeypatch)

    # Switch to a different authenticated user.
    client.cookies.clear()
    register_user(client, email="other@example.com")

    response = client.post(f"{IMPORTS_URL}/{import_id}/cancel")
    assert response.status_code == 404


# --------------------------------------------------
# INITIAL VERSION CREATION
# --------------------------------------------------


def test_create_resume_creates_initial_version(client):
    register_user(client)
    created = create_resume(client, "Versioned Resume")
    assert created.status_code == 201

    versions = version_list(client, created.json()["id"])
    assert versions.status_code == 200
    assert len(versions.json()) == 1
    assert versions.json()[0]["version_number"] == 1
