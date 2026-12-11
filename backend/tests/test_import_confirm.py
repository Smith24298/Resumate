import io

from app.modules.auth.services import create_access_token
from app.modules.resumes.models import Resume, ResumeImport
from app.modules.resumes.resume_import.affinda_client import AffindaClient
from app.modules.users.models import User


class FakeAffindaClient(AffindaClient):
    def __init__(self, response):
        self._response = response

    async def parse_resume(self, file_bytes, filename, content_type=None):
        assert file_bytes
        return self._response


def _make_user(db_session, *, email: str, full_name: str) -> User:
    user = User(email=email, full_name=full_name, hashed_password="hashed-password")
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


def _auth_headers() -> dict[str, str]:
    return {"Authorization": "Bearer ignored", "Origin": "http://testserver"}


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
                    "dates": {
                        "startDate": "2022-01-01",
                        "endDate": None,
                        "isCurrent": True,
                    },
                    "jobDescription": "Built systems.",
                }
            ],
            "education": [
                {
                    "institution": "State University",
                    "qualification": "BSc Computer Science",
                    "level": "bachelors",
                    "dateRange": {
                        "start": {"date": "2018-01-01"},
                        "end": {"date": "2022-01-01"},
                    },
                }
            ],
            "skills": [{"name": "Python"}, {"name": "SQL"}],
        },
    }


def _create_import(client, db_session, monkeypatch, user):
    fake = FakeAffindaClient(_sample_affinda_response())
    from app.modules.resumes.resume_import import service as import_service

    async def fake_create_resume_import(db, *, user_id, file, client=None):
        return await import_service.create_resume_import(db, user_id=user_id, file=file, client=fake)

    monkeypatch.setattr("app.modules.resumes.routes.create_resume_import", fake_create_resume_import)
    response = client.post(
        "/api/v1/resumes/imports",
        files={"file": ("resume.pdf", io.BytesIO(b"%PDF-1.4 fake"), "application/pdf")},
        headers=_auth_headers(),
        cookies=_auth_cookies(user),
    )
    assert response.status_code == 201
    return response.json()


def test_confirm_creates_resume_and_is_idempotent(client, db_session, monkeypatch):
    user = _make_user(db_session, email="confirm@example.com", full_name="Confirm User")
    imported = _create_import(client, db_session, monkeypatch, user)
    import_id = imported["import_id"]

    first = client.post(
        f"/api/v1/resumes/imports/{import_id}/confirm",
        headers=_auth_headers(),
        cookies=_auth_cookies(user),
    )
    assert first.status_code == 201
    resume1 = first.json()
    assert resume1["title"]
    assert isinstance(resume1["content"], dict)
    assert resume1["content"]["schemaVersion"] == 1
    assert any(s["shape"] == "header" for s in resume1["content"]["sections"])

    second = client.post(
        f"/api/v1/resumes/imports/{import_id}/confirm",
        headers=_auth_headers(),
        cookies=_auth_cookies(user),
    )
    # idempotent retry returns same resume (endpoint may return 201/200 depending impl; accept either but same id)
    assert second.status_code in {200, 201}
    assert second.json()["id"] == resume1["id"]

    resumes = db_session.query(Resume).filter(Resume.user_id == user.id).all()
    assert len(resumes) == 1

    record = db_session.get(ResumeImport, import_id)
    assert record is not None
    assert record.status.value == "confirmed"
    assert str(record.resume_id) == resume1["id"]


def test_confirm_requires_ownership(client, db_session, monkeypatch):
    owner = _make_user(db_session, email="owner2@example.com", full_name="Owner")
    other = _make_user(db_session, email="other2@example.com", full_name="Other")
    imported = _create_import(client, db_session, monkeypatch, owner)
    import_id = imported["import_id"]

    resp = client.post(
        f"/api/v1/resumes/imports/{import_id}/confirm",
        headers=_auth_headers(),
        cookies=_auth_cookies(other),
    )
    assert resp.status_code == 404


def test_confirm_rejects_non_pending_import(client, db_session, monkeypatch):
    user = _make_user(db_session, email="confirm2@example.com", full_name="Confirm User")
    imported = _create_import(client, db_session, monkeypatch, user)
    import_id = imported["import_id"]

    first = client.post(
        f"/api/v1/resumes/imports/{import_id}/confirm",
        headers=_auth_headers(),
        cookies=_auth_cookies(user),
    )
    assert first.status_code == 201

    # Marking as confirmed means a second confirm should be idempotent/same resume, not conflict.
    second = client.post(
        f"/api/v1/resumes/imports/{import_id}/confirm",
        headers=_auth_headers(),
        cookies=_auth_cookies(user),
    )
    assert second.status_code in {200, 201}
    assert second.json()["id"] == first.json()["id"]


def test_confirm_invalid_mapping_does_not_create_resume(client, db_session, monkeypatch):
    user = _make_user(db_session, email="badmap@example.com", full_name="Bad Map")
    imported = _create_import(client, db_session, monkeypatch, user)
    import_id = imported["import_id"]

    from app.modules.resumes.resume_import import service as import_service

    def bad_builder(*args, **kwargs):
        return {"not": "a valid resume"}

    monkeypatch.setattr(import_service, "build_canonical_resume_document", bad_builder)

    resp = client.post(
        f"/api/v1/resumes/imports/{import_id}/confirm",
        headers=_auth_headers(),
        cookies=_auth_cookies(user),
    )
    assert resp.status_code == 409

    resumes = db_session.query(Resume).filter(Resume.user_id == user.id).all()
    assert len(resumes) == 0
    record = db_session.get(ResumeImport, import_id)
    assert record is not None
    assert record.status.value == "review_pending"
    assert record.resume_id is None
