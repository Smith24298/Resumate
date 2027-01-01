"""Real concurrent version creation against the PostgreSQL test database.

Unlike the standard ``client`` fixture (one Session bound to an outer test
transaction), these tests override ``get_db`` with a factory that yields a fresh
Session per request from the session-scoped ``test_engine``. Each worker thread
uses its own TestClient and therefore its own database session and transaction,
so concurrent checkpoints exercise the real unique-constraint retry path in
``app.modules.versions.services.create_version_snapshot``.
"""

from __future__ import annotations

import threading
from collections.abc import Iterator
from copy import deepcopy
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.core.database.dependencies import get_db
from app.main import app
from app.modules.users.models import User
from app.modules.versions.hashing import snapshot_hash
from app.modules.versions.models import ResumeVersion

REGISTER_URL = "/api/v1/auth/register"
RESUMES_URL = "/api/v1/resumes/"


def _valid_content() -> dict:
    return {
        "schemaVersion": 1,
        "meta": {"title": "Concurrent Resume"},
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


def _modified_content() -> dict:
    content = deepcopy(_valid_content())
    content["sections"][0]["title"] = "Experience (updated)"
    return content


@pytest.fixture
def real_db(test_engine: Engine) -> Iterator[Engine]:
    previous_overrides = app.dependency_overrides.copy()

    def override_get_db() -> Iterator[Session]:
        db = Session(test_engine)
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        yield test_engine
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)


def _register_and_create_resume(client: TestClient) -> tuple[UUID, str, str]:
    email = f"{uuid4().hex}@example.com"
    register = client.post(
        REGISTER_URL,
        json={
            "full_name": "Concurrency Test User",
            "email": email,
            "password": "StrongPassword123!",
        },
    )
    assert register.status_code == 201, register.text
    user_id = UUID(register.json()["id"])
    token = client.cookies.get("access_token")
    assert token is not None

    created = client.post(RESUMES_URL, json={"title": "Concurrent Resume", "content": _valid_content()})
    assert created.status_code == 201, created.text
    return user_id, token, created.json()["id"]


def _create_in_threads(token: str, resume_id: str, worker_count: int, *, deduplicate: bool) -> list[tuple[int, dict]]:
    barrier = threading.Barrier(worker_count)
    results: list[tuple[int, dict]] = []
    errors: list[Exception] = []
    lock = threading.Lock()

    def worker(index: int) -> None:
        try:
            with TestClient(app) as client:
                client.cookies.set("access_token", token)
                barrier.wait(timeout=15)
                response = client.post(
                    f"{RESUMES_URL}{resume_id}/versions",
                    json={
                        "deduplicate": deduplicate,
                        "change_summary": f"Concurrent checkpoint {index}",
                    },
                )
            with lock:
                results.append((response.status_code, response.json()))
        except Exception as exc:  # noqa: BLE001 - surfaced below as an assertion failure
            with lock:
                errors.append(exc)

    threads = [threading.Thread(target=worker, args=(index,), name=f"version-worker-{index}") for index in range(worker_count)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=60)
        assert not thread.is_alive(), "Concurrent version creation thread timed out"

    assert errors == [], errors
    assert len(results) == worker_count
    return results


def test_concurrent_checkpoints_get_unique_sequential_numbers(real_db: Engine) -> None:
    user_id: UUID | None = None
    with TestClient(app) as setup_client:
        try:
            user_id, token, resume_id = _register_and_create_resume(setup_client)
            patch = setup_client.patch(f"{RESUMES_URL}{resume_id}", json={"content": _modified_content()})
            assert patch.status_code == 200, patch.text
            expected_hash = snapshot_hash("Concurrent Resume", _modified_content())

            worker_count = 8
            results = _create_in_threads(token, resume_id, worker_count, deduplicate=False)

            # No 500s and no lost updates: every forced checkpoint gets its own number.
            assert all(status_code == 201 for status_code, _ in results), results
            numbers = sorted(payload["version_number"] for _, payload in results)
            assert numbers == list(range(2, 2 + worker_count))
            assert len({payload["id"] for _, payload in results}) == worker_count
            assert all(payload["created"] is True for _, payload in results)
            assert all(payload["content_hash"] == expected_hash for _, payload in results)

            versions = setup_client.get(f"{RESUMES_URL}{resume_id}/versions").json()
            assert [v["version_number"] for v in versions] == list(range(1 + worker_count, 0, -1))
            assert len(versions) == worker_count + 1
            with Session(real_db) as check_db:
                count = check_db.scalar(
                    select(func.count()).select_from(ResumeVersion).where(ResumeVersion.resume_id == UUID(resume_id))
                )
            assert count == worker_count + 1
        finally:
            if user_id is not None:
                with real_db.begin() as connection:
                    connection.execute(delete(User).where(User.id == user_id))


def test_concurrent_dedup_checkpoints_never_500(real_db: Engine) -> None:
    user_id: UUID | None = None
    with TestClient(app) as setup_client:
        try:
            user_id, token, resume_id = _register_and_create_resume(setup_client)
            expected_hash = setup_client.get(f"{RESUMES_URL}{resume_id}/versions").json()[0]["content_hash"]

            worker_count = 6
            results = _create_in_threads(token, resume_id, worker_count, deduplicate=True)

            # All requests succeed without 500s. With identical content and
            # deduplicate=True, content-hash deduplication means no duplicate
            # row is created: every request returns 200 (created=False) against
            # the seeded version 1. This is correct dedup semantics, not a
            # missed checkpoint.
            assert all(status_code == 200 for status_code, _ in results), results
            assert all(payload["created"] is False for _, payload in results), results
            assert all(payload["version_number"] == 1 for _, payload in results), results
            assert all(payload["content_hash"] == expected_hash for _, payload in results)

            versions = setup_client.get(f"{RESUMES_URL}{resume_id}/versions").json()
            assert [v["version_number"] for v in versions] == [1]
            assert len(versions) == 1
            with Session(real_db) as check_db:
                count = check_db.scalar(
                    select(func.count()).select_from(ResumeVersion).where(ResumeVersion.resume_id == UUID(resume_id))
                )
            assert count == len(versions)
        finally:
            if user_id is not None:
                with real_db.begin() as connection:
                    connection.execute(delete(User).where(User.id == user_id))
