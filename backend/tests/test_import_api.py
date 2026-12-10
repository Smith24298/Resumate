import io

import pytest

from app.modules.auth.services import create_access_token
from app.modules.resumes.resume_import.affinda_client import AffindaClient
from app.modules.resumes.models import ResumeImport
from app.modules.users.models import User


class FakeAffindaClient(AffindaClient):
    def __init__(self, response):
        self._response = response

    async def parse_resume(self, file_bytes, filename, content_type=None):
        assert file_bytes
        assert filename
        return self._response


def _make_user(db_session, *, email: str, full_name: str) -> User:
    user = User(email=email, full_name=full_name, hashed_password="hashed-password")
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


def _auth_headers(user: User) -> dict[str, str]:
    return {
        "Authorization": "Bearer ignored",
        "Origin": "http://testserver",
    }


def _auth_cookies(user: User) -> dict[str, str]:
    return {"access_token": create_access_token(user.id)}


def _sample_affinda_response():
    return {
        "meta": {"identifier": "resume-parser", "modelVersion": "1.0"},
        "data": {
            "name": {"raw": "Jane Doe", "first": "Jane", "last": "Doe"},
            "emails": ["jane@example.com"],
            "phoneNumbers": ["+1-555-5555"],
            "summary": "Experienced engineer.",
            "workExperience": [
                {
                    "jobTitle": "Engineer",
                    "organization": "Acme",
                    "dates": {"start": {"date": "2022-01-01", "precision": "month"}},
                    "jobDescription": "Built systems.",
                    "unknownThing": {"keep": "me"},
                }
            ],
            "education": [],
            "skills": [{"name": "Python"}],
            "customWeirdField": {"nested": [1, 2, 3]},
        },
    }


def test_import_upload_creates_review_pending_import(client, db_session, monkeypatch):
    user = _make_user(db_session, email="import@example.com", full_name="Import User")
    fake = FakeAffindaClient(_sample_affinda_response())

    from app.modules.resumes.resume_import import service as import_service

    async def fake_create_resume_import(db, *, user_id, file, client=None):
        return await import_service.create_resume_import(db, user_id=user_id, file=file, client=fake)

    monkeypatch.setattr("app.modules.resumes.routes.create_resume_import", fake_create_resume_import)

    response = client.post(
        "/api/v1/resumes/imports",
        files={"file": ("resume.pdf", io.BytesIO(b"%PDF-1.4 fake"), "application/pdf")},
        headers=_auth_headers(user),
        cookies=_auth_cookies(user),
    )

    assert response.status_code == 201
    payload = response.json()
    assert payload["status"] == "review_pending"
    assert payload["source"]["filename"] == "resume.pdf"
    assert payload["source"]["parser"] == "affinda"
    assert payload["resume_id"] is None
    assert "raw_parser_response" not in payload

    section_keys = [s["key"] for s in payload["sections"]]
    assert "personal_info" in section_keys
    assert "summary" in section_keys
    assert "work_experience" in section_keys
    assert "skills" in section_keys
    assert "additional_info" in section_keys

    # unknown nested field preserved in work entry
    work = next(s for s in payload["sections"] if s["key"] == "work_experience")
    field_keys = [f["key"] for f in work["entries"][0]["fields"]]
    assert "unknown_unknownThing" in field_keys

    # persisted in DB with raw parser response
    record = db_session.get(ResumeImport, payload["import_id"])
    assert record is not None
    assert record.user_id == user.id
    assert record.raw_parser_response["data"]["customWeirdField"] == {"nested": [1, 2, 3]}


def test_get_import_enforces_ownership(client, db_session, monkeypatch):
    owner = _make_user(db_session, email="owner@example.com", full_name="Owner")
    other = _make_user(db_session, email="other@example.com", full_name="Other")
    fake = FakeAffindaClient(_sample_affinda_response())
    from app.modules.resumes.resume_import import service as import_service

    async def fake_create_resume_import(db, *, user_id, file, client=None):
        return await import_service.create_resume_import(db, user_id=user_id, file=file, client=fake)

    monkeypatch.setattr("app.modules.resumes.routes.create_resume_import", fake_create_resume_import)

    created = client.post(
        "/api/v1/resumes/imports",
        files={"file": ("resume.pdf", io.BytesIO(b"%PDF-1.4 fake"), "application/pdf")},
        headers=_auth_headers(owner),
        cookies=_auth_cookies(owner),
    )
    import_id = created.json()["import_id"]

    response = client.get(
        f"/api/v1/resumes/imports/{import_id}",
        headers={"Authorization": "Bearer ignored"},
        cookies=_auth_cookies(other),
    )
    assert response.status_code == 404


def test_patch_review_persists_selection_and_edits(client, db_session, monkeypatch):
    user = _make_user(db_session, email="patch@example.com", full_name="Patch User")
    fake = FakeAffindaClient(_sample_affinda_response())
    from app.modules.resumes.resume_import import service as import_service

    async def fake_create_resume_import(db, *, user_id, file, client=None):
        return await import_service.create_resume_import(db, user_id=user_id, file=file, client=fake)

    monkeypatch.setattr("app.modules.resumes.routes.create_resume_import", fake_create_resume_import)

    created = client.post(
        "/api/v1/resumes/imports",
        files={"file": ("resume.pdf", io.BytesIO(b"%PDF-1.4 fake"), "application/pdf")},
        headers=_auth_headers(user),
        cookies=_auth_cookies(user),
    )
    payload = created.json()
    import_id = payload["import_id"]

    # deselect skills section and edit summary value
    for section in payload["sections"]:
        if section["key"] == "skills":
            section["selected"] = False
            for entry in section["entries"]:
                entry["selected"] = False
        if section["key"] == "summary":
            section["entries"][0]["fields"][0]["value"] = "Edited summary."

    patched = client.patch(
        f"/api/v1/resumes/imports/{import_id}/review",
        json={"sections": payload["sections"]},
        headers=_auth_headers(user),
        cookies=_auth_cookies(user),
    )
    assert patched.status_code == 200
    patched_payload = patched.json()
    skills = next(s for s in patched_payload["sections"] if s["key"] == "skills")
    summary = next(s for s in patched_payload["sections"] if s["key"] == "summary")
    assert skills["selected"] is False
    assert summary["entries"][0]["fields"][0]["value"] == "Edited summary."

    # survives refetch
    refetched = client.get(
        f"/api/v1/resumes/imports/{import_id}",
        headers={"Authorization": "Bearer ignored"},
        cookies=_auth_cookies(user),
    )
    assert refetched.status_code == 200
    ref_summary = next(s for s in refetched.json()["sections"] if s["key"] == "summary")
    assert ref_summary["entries"][0]["fields"][0]["value"] == "Edited summary."


def test_patch_review_rejects_mismatched_ids(client, db_session, monkeypatch):
    user = _make_user(db_session, email="badpatch@example.com", full_name="Bad Patch")
    fake = FakeAffindaClient(_sample_affinda_response())
    from app.modules.resumes.resume_import import service as import_service

    async def fake_create_resume_import(db, *, user_id, file, client=None):
        return await import_service.create_resume_import(db, user_id=user_id, file=file, client=fake)

    monkeypatch.setattr("app.modules.resumes.routes.create_resume_import", fake_create_resume_import)

    created = client.post(
        "/api/v1/resumes/imports",
        files={"file": ("resume.pdf", io.BytesIO(b"%PDF-1.4 fake"), "application/pdf")},
        headers=_auth_headers(user),
        cookies=_auth_cookies(user),
    )
    payload = created.json()
    import_id = payload["import_id"]
    payload["sections"][0]["id"] = "different-id"

    patched = client.patch(
        f"/api/v1/resumes/imports/{import_id}/review",
        json={"sections": payload["sections"]},
        headers=_auth_headers(user),
        cookies=_auth_cookies(user),
    )
    assert patched.status_code == 409


def test_import_rejects_unsupported_extension(client, db_session):
    user = _make_user(db_session, email="badext@example.com", full_name="Bad Ext")
    response = client.post(
        "/api/v1/resumes/imports",
        files={"file": ("resume.txt", io.BytesIO(b"hello"), "text/plain")},
        headers=_auth_headers(user),
        cookies=_auth_cookies(user),
    )
    assert response.status_code == 415


def test_import_requires_auth(client):
    response = client.post(
        "/api/v1/resumes/imports",
        files={"file": ("resume.pdf", io.BytesIO(b"%PDF-1.4 fake"), "application/pdf")},
        headers={"Origin": "http://testserver"},
    )
    assert response.status_code == 401
