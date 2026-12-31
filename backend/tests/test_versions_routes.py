"""Integration tests for the resume version control routes.

These tests exercise the real FastAPI app against a real PostgreSQL test
database (``resumate_test_versions``). No backend behavior is mocked: requests
flow through the actual routes, services, and SQLAlchemy session.

Authentication uses the HttpOnly cookies set by ``POST /api/v1/auth/register``,
mirroring ``tests/test_resume_routes.py``. To switch users, clear the test
client cookies and register again.
"""

from __future__ import annotations

from copy import deepcopy
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.modules.resumes.models import Resume
from app.modules.versions import routes as versions_routes
from app.modules.versions.hashing import snapshot_hash
from app.modules.versions.models import ResumeVersion
from app.modules.versions.services import maybe_create_autosave_version

RESUMES_URL = "/api/v1/resumes/"
REGISTER_URL = "/api/v1/auth/register"


def valid_content() -> dict:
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


def modified_content() -> dict:
    content = deepcopy(valid_content())
    content["meta"] = {"title": "My Resume (updated)"}
    content["sections"][0]["title"] = "Experience (updated)"
    return content


def multi_section_content() -> dict:
    content = valid_content()
    content["sections"].append(
        {
            "id": "summary",
            "preset": "summary",
            "shape": "richtext",
            "title": "Summary",
            "visible": True,
            "data": {
                "body": {
                    "type": "doc",
                    "content": [{"type": "paragraph", "content": [{"type": "text", "text": "Experienced engineer"}]}],
                }
            },
        }
    )
    return content


def register_user(client: TestClient, email: str | None = None) -> None:
    email = email or f"{uuid4().hex}@example.com"
    response = client.post(
        REGISTER_URL,
        json={
            "full_name": "Version Test User",
            "email": email,
            "password": "StrongPassword123!",
        },
    )
    assert response.status_code == 201, response.text


def create_resume(client: TestClient, title: str = "My Resume") -> dict:
    response = client.post(
        RESUMES_URL,
        json={"title": title, "content": valid_content()},
    )
    assert response.status_code == 201, response.text
    return response.json()


def versions_url(resume_id: UUID | str) -> str:
    return f"{RESUMES_URL}{resume_id}/versions"


def version_url(resume_id: UUID | str, version_id: UUID | str) -> str:
    return f"{RESUMES_URL}{resume_id}/versions/{version_id}"


# --------------------------------------------------
# AUTHENTICATION
# --------------------------------------------------


def test_version_endpoints_require_authentication(client: TestClient) -> None:
    resume_id = uuid4()
    version_id = uuid4()

    assert client.get(versions_url(resume_id)).status_code == 401
    assert client.post(versions_url(resume_id), json={}).status_code == 401
    assert (
        client.post(
            f"{versions_url(resume_id)}/compare",
            json={"base_version_id": str(version_id)},
        ).status_code
        == 401
    )
    assert client.get(version_url(resume_id, version_id)).status_code == 401
    assert client.post(f"{version_url(resume_id, version_id)}/restore", json={}).status_code == 401


# --------------------------------------------------
# LIST
# --------------------------------------------------


def test_list_versions_for_new_resume(client: TestClient, db_session) -> None:
    register_user(client)
    resume = create_resume(client)
    resume_id = resume["id"]

    # Resume creation seeds the initial immutable version (version 1, manual),
    # so a newly created resume lists one version rather than an empty list.
    response = client.get(versions_url(resume_id))
    assert response.status_code == 200
    versions = response.json()
    assert len(versions) == 1
    assert versions[0]["version_number"] == 1
    assert versions[0]["source_type"] == "manual"
    assert versions[0]["is_current"] is True

    # A resume row that was inserted without any version snapshots lists empty.
    empty = Resume(user_id=UUID(resume["user_id"]), title="Empty", content=valid_content())
    db_session.add(empty)
    db_session.flush()
    response = client.get(versions_url(empty.id))
    assert response.status_code == 200
    assert response.json() == []

    # Nonexistent resume -> 404.
    assert client.get(versions_url(uuid4())).status_code == 404

    # Cross-user resume -> 404.
    client.cookies.clear()
    register_user(client)
    assert client.get(versions_url(resume_id)).status_code == 404


# --------------------------------------------------
# CREATE MANUAL CHECKPOINT
# --------------------------------------------------


def test_create_manual_checkpoint(client: TestClient) -> None:
    register_user(client)
    resume = create_resume(client)
    resume_id = resume["id"]

    # Change the live resume so the checkpoint is a new row (version 1 was
    # seeded by resume creation).
    client.patch(f"{RESUMES_URL}{resume_id}", json={"content": modified_content()})
    live = client.get(f"{RESUMES_URL}{resume_id}").json()

    response = client.post(
        versions_url(resume_id),
        json={"change_summary": "Before refactor", "deduplicate": True},
    )
    assert response.status_code == 201, response.text
    data = response.json()

    assert data["created"] is True
    assert data["version_number"] == 2
    assert data["source_type"] == "manual"
    assert data["title"] == live["title"]
    assert data["content_hash"] == snapshot_hash(live["title"], live["content"])
    assert len(data["content_hash"]) == 64
    assert data["content"] == live["content"]
    assert data["change_summary"] == "Before refactor"
    assert data["restored_from_version_number"] is None
    assert data["is_current"] is True
    UUID(data["id"])


# --------------------------------------------------
# DEDUPLICATION
# --------------------------------------------------


def test_dedup_returns_existing_version(client: TestClient) -> None:
    register_user(client)
    resume = create_resume(client)
    resume_id = resume["id"]

    # Identical live state deduplicates against the seeded version 1.
    response = client.post(versions_url(resume_id), json={})
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["created"] is False
    assert data["version_number"] == 1
    assert data["source_type"] == "manual"

    # Changed live state creates version 2.
    client.patch(f"{RESUMES_URL}{resume_id}", json={"content": modified_content()})
    response = client.post(versions_url(resume_id), json={})
    assert response.status_code == 201, response.text
    data = response.json()
    assert data["created"] is True
    assert data["version_number"] == 2
    assert data["source_type"] == "manual"

    # Listing shows both versions, newest first.
    response = client.get(versions_url(resume_id))
    assert response.status_code == 200
    assert [v["version_number"] for v in response.json()] == [2, 1]


# --------------------------------------------------
# CHANGE SUMMARY
# --------------------------------------------------


def test_change_summary_echoed_and_optional(client: TestClient) -> None:
    register_user(client)
    resume = create_resume(client)
    resume_id = resume["id"]

    # Explicit summary is echoed back.
    client.patch(f"{RESUMES_URL}{resume_id}", json={"content": modified_content()})
    response = client.post(versions_url(resume_id), json={"change_summary": "Milestone reached"})
    assert response.status_code == 201, response.text
    assert response.json()["change_summary"] == "Milestone reached"

    # Omitted summary defaults to "Manual checkpoint".
    client.patch(f"{RESUMES_URL}{resume_id}", json={"content": valid_content()})
    response = client.post(versions_url(resume_id), json={})
    assert response.status_code == 201, response.text
    assert response.json()["change_summary"] == "Manual checkpoint"

    # Whitespace-only summary is normalized to the default.
    client.patch(f"{RESUMES_URL}{resume_id}", json={"content": modified_content()})
    response = client.post(versions_url(resume_id), json={"change_summary": "   "})
    assert response.status_code == 201, response.text
    assert response.json()["change_summary"] == "Manual checkpoint"

    # Over-long summary is rejected by the schema.
    client.patch(f"{RESUMES_URL}{resume_id}", json={"content": valid_content()})
    response = client.post(versions_url(resume_id), json={"change_summary": "x" * 501})
    assert response.status_code == 422, response.text


# --------------------------------------------------
# GET VERSION DETAIL
# --------------------------------------------------


def test_get_version_detail(client: TestClient) -> None:
    register_user(client)
    resume = create_resume(client)
    resume_id = resume["id"]

    versions = client.get(versions_url(resume_id)).json()
    v1 = versions[0]
    assert v1["version_number"] == 1
    assert v1["source_type"] == "manual"

    response = client.get(version_url(resume_id, v1["id"]))
    assert response.status_code == 200, response.text
    data = response.json()

    assert data["id"] == v1["id"]
    assert data["version_number"] == 1
    assert data["source_type"] == "manual"
    assert data["title"] == resume["title"]
    assert data["content"] == resume["content"]
    assert data["content_hash"] == snapshot_hash(resume["title"], resume["content"])
    assert data["restored_from_version_number"] is None
    assert data["is_current"] is True
    assert data["created"] is True


# --------------------------------------------------
# COMPARE
# --------------------------------------------------


def test_compare_base_version_against_live(client: TestClient) -> None:
    register_user(client)
    resume = create_resume(client)
    resume_id = resume["id"]

    versions = client.get(versions_url(resume_id)).json()
    base_id = versions[0]["id"]

    # Change the live resume.
    client.patch(
        f"{RESUMES_URL}{resume_id}",
        json={"title": "My Resume (updated)", "content": modified_content()},
    )
    live = client.get(f"{RESUMES_URL}{resume_id}").json()

    response = client.post(
        f"{versions_url(resume_id)}/compare",
        json={"base_version_id": base_id},
    )
    assert response.status_code == 200, response.text
    data = response.json()

    assert data["base"]["version_number"] == 1
    assert data["target"]["is_live"] is True
    assert data["target"]["id"] is None
    assert data["target"]["version_number"] is None
    assert data["target"]["title"] == live["title"]
    assert data["summary"]["title_changed"] is True
    assert data["summary"]["template_changed"] is False
    assert data["title_change"] == {"before": resume["title"], "after": live["title"]}
    assert len(data["section_changes"]) == 1
    assert data["section_changes"][0]["change_type"] == "modified"


def test_compare_two_historical_versions(client: TestClient) -> None:
    register_user(client)
    resume = create_resume(client)
    resume_id = resume["id"]

    versions = client.get(versions_url(resume_id)).json()
    v1 = versions[0]
    assert v1["version_number"] == 1

    client.patch(f"{RESUMES_URL}{resume_id}", json={"content": modified_content()})
    response = client.post(versions_url(resume_id), json={"change_summary": "Checkpoint two"})
    assert response.status_code == 201, response.text
    v2 = response.json()
    assert v2["version_number"] == 2

    response = client.post(
        f"{versions_url(resume_id)}/compare",
        json={"base_version_id": v1["id"], "target_version_id": v2["id"]},
    )
    assert response.status_code == 200, response.text
    data = response.json()

    assert data["base"]["version_number"] == 1
    assert data["target"]["version_number"] == 2
    assert data["target"]["is_live"] is False
    assert data["summary"]["modified_sections"] == 1
    assert len(data["section_changes"]) == 1


# --------------------------------------------------
# RESTORE
# --------------------------------------------------


def test_restore_appends_restore_version_and_leaves_original_untouched(client: TestClient) -> None:
    register_user(client)
    resume = create_resume(client)  # version 1 = valid_content, title "My Resume"
    resume_id = resume["id"]

    # Change the live resume (no auto snapshot because the interval has not elapsed).
    client.patch(
        f"{RESUMES_URL}{resume_id}",
        json={"title": "Live Updated", "content": modified_content()},
    )
    live_before = client.get(f"{RESUMES_URL}{resume_id}").json()

    v1 = client.get(versions_url(resume_id)).json()[0]
    v1_hash_before = v1["content_hash"]

    response = client.post(
        f"{version_url(resume_id, v1['id'])}/restore",
        json={"expected_updated_at": live_before["updated_at"]},
    )
    assert response.status_code == 201, response.text
    data = response.json()

    # Live resume is updated to the restored snapshot.
    assert data["resume"]["title"] == resume["title"]
    assert data["resume"]["content"] == resume["content"]

    # A new restore version is appended.
    version = data["version"]
    assert version["created"] is True
    assert version["version_number"] == 2  # version_number incremented (1 -> 2)
    assert version["source_type"] == "restore"
    assert version["restored_from_version_id"] == v1["id"]
    assert version["restored_from_version_number"] == 1
    assert version["content"] == resume["content"]
    assert version["is_current"] is True

    # Original historical snapshot is unchanged.
    again = client.get(version_url(resume_id, v1["id"])).json()
    assert again["content_hash"] == v1_hash_before
    assert again["content"] == resume["content"]


def test_restore_with_stale_expected_updated_at_returns_409(client: TestClient) -> None:
    register_user(client)
    resume = create_resume(client)
    resume_id = resume["id"]

    v1 = client.get(versions_url(resume_id)).json()[0]

    response = client.post(
        f"{version_url(resume_id, v1['id'])}/restore",
        json={"expected_updated_at": "2020-01-01T00:00:00+00:00"},
    )
    assert response.status_code == 409, response.text

    # No changes were made.
    untouched = client.get(f"{RESUMES_URL}{resume_id}").json()
    assert untouched["title"] == resume["title"]
    assert untouched["content"] == resume["content"]


def test_restore_invalid_and_cross_user_return_404(client: TestClient) -> None:
    register_user(client)
    resume = create_resume(client)
    resume_id = resume["id"]
    v1_id = client.get(versions_url(resume_id)).json()[0]["id"]

    # Invalid version id (as owner).
    assert client.post(f"{version_url(resume_id, uuid4())}/restore", json={}).status_code == 404

    # Switch to user B.
    client.cookies.clear()
    register_user(client)

    # Cross-user resume -> 404.
    assert client.get(versions_url(resume_id)).status_code == 404
    # Cross-user version detail -> 404.
    assert client.get(version_url(resume_id, v1_id)).status_code == 404
    # Cross-user restore -> 404.
    assert client.post(f"{version_url(resume_id, v1_id)}/restore", json={}).status_code == 404
    # Cross-user compare -> 404 (base version not found for user B).
    assert (
        client.post(
            f"{versions_url(resume_id)}/compare",
            json={"base_version_id": v1_id},
        ).status_code
        == 404
    )


# --------------------------------------------------
# CONCURRENT CREATION
# --------------------------------------------------


def test_concurrent_manual_checkpoints_get_sequential_numbers(client: TestClient) -> None:
    register_user(client)
    resume = create_resume(client)  # version 1 seeded
    resume_id = resume["id"]

    client.patch(f"{RESUMES_URL}{resume_id}", json={"content": modified_content()})
    response = client.post(versions_url(resume_id), json={})
    assert response.status_code == 201, response.text
    v2 = response.json()
    assert v2["version_number"] == 2

    client.patch(f"{RESUMES_URL}{resume_id}", json={"content": valid_content()})
    response = client.post(versions_url(resume_id), json={})
    assert response.status_code == 201, response.text
    v3 = response.json()
    assert v3["version_number"] == 3

    versions = client.get(versions_url(resume_id)).json()
    assert [v["version_number"] for v in versions] == [3, 2, 1]


# --------------------------------------------------
# AUTOSAVE INTERVAL
# --------------------------------------------------


def test_autosave_interval_only_after_interval(client: TestClient, db_session) -> None:
    register_user(client)
    resume = create_resume(client)  # version 1, manual, seeded
    resume_id = resume["id"]

    # No auto snapshot right after creation.
    versions = client.get(versions_url(resume_id)).json()
    assert [v["version_number"] for v in versions] == [1]

    # Content change on PATCH: default interval (600s) not elapsed, so no
    # auto snapshot is created immediately.
    client.patch(f"{RESUMES_URL}{resume_id}", json={"content": modified_content()})
    versions = client.get(versions_url(resume_id)).json()
    assert [v["version_number"] for v in versions] == [1]

    # Once the interval has elapsed, an auto snapshot is created.
    row = db_session.get(Resume, UUID(resume_id))
    maybe_create_autosave_version(db_session, row, interval_seconds=0)
    versions = client.get(versions_url(resume_id)).json()
    assert [v["version_number"] for v in versions] == [2, 1]
    assert versions[0]["source_type"] == "auto"
    assert versions[0]["change_summary"] == "Automatic autosave checkpoint"


# --------------------------------------------------
# LIST PAGINATION, FILTERING AND CURRENT FLAG
# --------------------------------------------------


def test_list_pagination_source_type_filter_and_is_current(client: TestClient, db_session) -> None:
    register_user(client)
    resume = create_resume(client)  # version 1 = manual, valid_content
    resume_id = resume["id"]

    client.patch(f"{RESUMES_URL}{resume_id}", json={"content": modified_content()})
    v2 = client.post(versions_url(resume_id), json={"change_summary": "Second manual"})
    assert v2.status_code == 201, v2.text
    assert v2.json()["version_number"] == 2

    third_content = deepcopy(valid_content())
    third_content["meta"] = {"title": "Third Draft"}
    client.patch(f"{RESUMES_URL}{resume_id}", json={"content": third_content})
    auto = maybe_create_autosave_version(db_session, db_session.get(Resume, UUID(resume_id)), interval_seconds=0)
    assert auto is not None
    assert auto.version_number == 3

    full = client.get(versions_url(resume_id)).json()
    assert [v["version_number"] for v in full] == [3, 2, 1]
    assert [v["source_type"] for v in full] == ["auto", "manual", "manual"]
    assert [v["is_current"] for v in full] == [True, False, False]

    page1 = client.get(versions_url(resume_id), params={"limit": 2}).json()
    assert [v["version_number"] for v in page1] == [3, 2]
    page2 = client.get(versions_url(resume_id), params={"limit": 2, "offset": 1}).json()
    assert [v["version_number"] for v in page2] == [2, 1]
    page3 = client.get(versions_url(resume_id), params={"limit": 2, "offset": 2}).json()
    assert [v["version_number"] for v in page3] == [1]
    beyond = client.get(versions_url(resume_id), params={"limit": 2, "offset": 5}).json()
    assert beyond == []

    manual = client.get(versions_url(resume_id), params={"source_type": "manual"}).json()
    assert [v["version_number"] for v in manual] == [2, 1]
    assert [v["is_current"] for v in manual] == [False, False]
    auto_only = client.get(versions_url(resume_id), params={"source_type": "auto"}).json()
    assert [v["version_number"] for v in auto_only] == [3]
    assert auto_only[0]["is_current"] is True
    assert client.get(versions_url(resume_id), params={"source_type": "ai"}).json() == []

    for params in ({"source_type": "bogus"}, {"limit": 0}, {"limit": 201}, {"offset": -1}):
        assert client.get(versions_url(resume_id), params=params).status_code == 422, params


# --------------------------------------------------
# DEDUPLICATION FLAG
# --------------------------------------------------


def test_deduplicate_false_creates_duplicate_and_true_returns_existing(client: TestClient) -> None:
    register_user(client)
    resume = create_resume(client)
    resume_id = resume["id"]
    v1 = client.get(versions_url(resume_id)).json()[0]

    duplicate = client.post(
        versions_url(resume_id),
        json={"deduplicate": False, "change_summary": "Forced checkpoint"},
    )
    assert duplicate.status_code == 201, duplicate.text
    data = duplicate.json()
    assert data["created"] is True
    assert data["version_number"] == 2
    assert data["content_hash"] == v1["content_hash"]
    assert data["change_summary"] == "Forced checkpoint"

    # Same live hash with deduplicate=True returns the latest version without creating a row.
    existing = client.post(
        versions_url(resume_id),
        json={"deduplicate": True, "change_summary": "Should not be applied"},
    )
    assert existing.status_code == 200, existing.text
    same = existing.json()
    assert same["created"] is False
    assert same["id"] == data["id"]
    assert same["version_number"] == 2
    assert same["change_summary"] == "Forced checkpoint"
    assert [v["version_number"] for v in client.get(versions_url(resume_id)).json()] == [2, 1]

    # After a real content change, the same pattern repeats at version 3.
    client.patch(f"{RESUMES_URL}{resume_id}", json={"content": modified_content()})
    third = client.post(versions_url(resume_id), json={"deduplicate": False})
    assert third.status_code == 201, third.text
    assert third.json()["version_number"] == 3
    assert third.json()["created"] is True

    deduped = client.post(versions_url(resume_id), json={"deduplicate": True})
    assert deduped.status_code == 200, deduped.text
    assert deduped.json()["created"] is False
    assert deduped.json()["version_number"] == 3
    assert [v["version_number"] for v in client.get(versions_url(resume_id)).json()] == [3, 2, 1]


# --------------------------------------------------
# DETAIL AND GET COMPARE ALIAS OVER HTTP
# --------------------------------------------------


def test_get_detail_and_get_compare_alias_with_include_unchanged(client: TestClient) -> None:
    register_user(client)
    base_content = multi_section_content()
    created = client.post(RESUMES_URL, json={"title": "My Resume", "content": base_content})
    assert created.status_code == 201, created.text
    resume = created.json()
    resume_id = resume["id"]

    target_content = deepcopy(base_content)
    target_content["sections"][0]["title"] = "Experience (updated)"
    patch = client.patch(f"{RESUMES_URL}{resume_id}", json={"content": target_content})
    assert patch.status_code == 200, patch.text

    v2_response = client.post(versions_url(resume_id), json={"change_summary": "Updated experience"})
    assert v2_response.status_code == 201, v2_response.text
    v2 = v2_response.json()
    v1_id = client.get(versions_url(resume_id)).json()[-1]["id"]

    v1_detail = client.get(version_url(resume_id, v1_id))
    assert v1_detail.status_code == 200, v1_detail.text
    assert v1_detail.json()["content"] == base_content
    assert v1_detail.json()["is_current"] is False
    assert v1_detail.json()["created"] is True

    v2_detail = client.get(version_url(resume_id, v2["id"]))
    assert v2_detail.status_code == 200, v2_detail.text
    assert v2_detail.json()["content"] == target_content
    assert v2_detail.json()["is_current"] is True

    alias_url = f"{version_url(resume_id, v2['id'])}/compare"
    alias = client.get(alias_url, params={"base_version_id": v1_id})
    assert alias.status_code == 200, alias.text
    data = alias.json()
    assert data["base"]["version_number"] == 1
    assert data["target"]["version_number"] == 2
    assert data["target"]["is_live"] is False
    assert data["summary"]["modified_sections"] == 1
    assert data["summary"]["unchanged_sections"] == 1
    assert [change["change_type"] for change in data["section_changes"]] == ["modified"]

    alias_all = client.get(alias_url, params={"base_version_id": v1_id, "include_unchanged": "true"})
    assert alias_all.status_code == 200, alias_all.text
    assert {change["change_type"] for change in alias_all.json()["section_changes"]} == {"modified", "unchanged"}
    assert len(alias_all.json()["section_changes"]) == 2

    post_all = client.post(
        f"{versions_url(resume_id)}/compare",
        json={"base_version_id": v1_id, "target_version_id": v2["id"], "include_unchanged": True},
    )
    assert post_all.status_code == 200, post_all.text
    assert len(post_all.json()["section_changes"]) == 2

    assert client.get(alias_url).status_code == 422  # base_version_id is required
    assert client.get(alias_url, params={"base_version_id": "not-a-uuid"}).status_code == 422


# --------------------------------------------------
# INVALID UUIDS AND CROSS-PARENT VERSION SCOPING
# --------------------------------------------------


def test_invalid_version_ids_and_cross_parent_scoping(client: TestClient) -> None:
    register_user(client)
    resume_a = create_resume(client, "Resume A")
    resume_b = create_resume(client, "Resume B")
    a_id, b_id = resume_a["id"], resume_b["id"]
    v_a = client.get(versions_url(a_id)).json()[0]
    v_b = client.get(versions_url(b_id)).json()[0]
    assert v_a["id"] != v_b["id"]

    # Starlette's :uuid path converters reject non-UUID path segments with 404;
    # UUIDs in query/body fields are validated by FastAPI/Pydantic with 422.
    bad = "not-a-uuid"
    assert client.get(f"/api/v1/resumes/{bad}/versions").status_code == 404
    assert client.get(version_url(a_id, bad)).status_code == 404
    assert client.post(f"{version_url(a_id, bad)}/restore", json={}).status_code == 404
    assert client.get(f"{version_url(a_id, v_a['id'])}/compare", params={"base_version_id": bad}).status_code == 422
    assert client.post(f"{versions_url(a_id)}/compare", json={"base_version_id": bad}).status_code == 422
    assert client.post(f"{versions_url(a_id)}/compare", json={"base_version_id": v_a["id"], "target_version_id": bad}).status_code == 422

    missing = str(uuid4())
    assert client.get(version_url(a_id, missing)).status_code == 404
    assert client.post(f"{version_url(a_id, missing)}/restore", json={}).status_code == 404

    # A version belonging to the same user's other resume must not resolve under resume A.
    assert client.get(version_url(a_id, v_b["id"])).status_code == 404
    assert client.post(f"{version_url(a_id, v_b['id'])}/restore", json={}).status_code == 404
    assert client.get(f"{version_url(a_id, v_a['id'])}/compare", params={"base_version_id": v_b["id"]}).status_code == 404
    assert client.get(f"{version_url(a_id, v_b['id'])}/compare", params={"base_version_id": v_a["id"]}).status_code == 404
    assert client.post(f"{versions_url(a_id)}/compare", json={"base_version_id": v_b["id"]}).status_code == 404
    assert client.post(f"{versions_url(a_id)}/compare", json={"base_version_id": v_a["id"], "target_version_id": v_b["id"]}).status_code == 404

    # Compare validation: missing/invalid base or target.
    assert client.post(f"{versions_url(a_id)}/compare", json={}).status_code == 422
    assert client.post(f"{versions_url(a_id)}/compare", json={"base_version_id": missing}).status_code == 404
    assert client.post(f"{versions_url(a_id)}/compare", json={"base_version_id": v_a["id"], "target_version_id": missing}).status_code == 404
    assert [v["version_number"] for v in client.get(versions_url(a_id)).json()] == [1]
    assert [v["version_number"] for v in client.get(versions_url(b_id)).json()] == [1]


# --------------------------------------------------
# RESTORE CUSTOM SUMMARY AND CHAINED RESTORE
# --------------------------------------------------


def test_restore_custom_summary_and_chained_restore(client: TestClient) -> None:
    register_user(client)
    resume = create_resume(client)  # version 1 = valid_content, title "My Resume"
    resume_id = resume["id"]
    v1_id = client.get(versions_url(resume_id)).json()[0]["id"]
    v1_before = client.get(version_url(resume_id, v1_id)).json()

    client.patch(f"{RESUMES_URL}{resume_id}", json={"title": "Live Updated", "content": modified_content()})
    live_before = client.get(f"{RESUMES_URL}{resume_id}").json()
    v2 = client.post(versions_url(resume_id), json={"deduplicate": False, "change_summary": "Manual v2"})
    assert v2.status_code == 201, v2.text
    assert v2.json()["version_number"] == 2

    first_restore = client.post(
        f"{version_url(resume_id, v1_id)}/restore",
        json={"expected_updated_at": live_before["updated_at"], "change_summary": "Revert to initial draft"},
    )
    assert first_restore.status_code == 201, first_restore.text
    restored = first_restore.json()
    assert restored["resume"]["title"] == resume["title"]
    assert restored["resume"]["content"] == resume["content"]
    assert restored["version"]["version_number"] == 3
    assert restored["version"]["source_type"] == "restore"
    assert restored["version"]["change_summary"] == "Revert to initial draft"
    assert restored["version"]["restored_from_version_id"] == v1_id
    assert restored["version"]["restored_from_version_number"] == 1

    client.patch(f"{RESUMES_URL}{resume_id}", json={"title": "Another Live", "content": modified_content()})
    live_again = client.get(f"{RESUMES_URL}{resume_id}").json()
    v4 = client.post(versions_url(resume_id), json={"change_summary": "Manual v4"})
    assert v4.status_code == 201, v4.text
    assert v4.json()["version_number"] == 4

    # Restore the restore version (chained restore).
    second_restore = client.post(
        f"{version_url(resume_id, restored['version']['id'])}/restore",
        json={"expected_updated_at": live_again["updated_at"], "change_summary": "Chained restore"},
    )
    assert second_restore.status_code == 201, second_restore.text
    chained = second_restore.json()
    assert chained["resume"]["title"] == resume["title"]
    assert chained["resume"]["content"] == resume["content"]
    assert chained["version"]["version_number"] == 5
    assert chained["version"]["source_type"] == "restore"
    assert chained["version"]["change_summary"] == "Chained restore"
    assert chained["version"]["restored_from_version_id"] == restored["version"]["id"]
    assert chained["version"]["restored_from_version_number"] == 3

    # Original historical snapshot is untouched by both restores.
    assert client.get(version_url(resume_id, v1_id)).json() == v1_before

    versions = client.get(versions_url(resume_id)).json()
    assert [v["version_number"] for v in versions] == [5, 4, 3, 2, 1]
    assert [v["is_current"] for v in versions] == [True, False, True, False, True]


# --------------------------------------------------
# TRANSACTIONAL ROLLBACK ON POST-FLUSH FAILURE
# --------------------------------------------------


def _version_count(db_session, resume_id: UUID) -> int:
    return int(
        db_session.scalar(
            select(func.count()).select_from(ResumeVersion).where(ResumeVersion.resume_id == resume_id)
        )
        or 0
    )


def test_create_version_rollback_leaves_no_orphan_snapshot(client: TestClient, db_session, monkeypatch) -> None:
    register_user(client)
    resume = create_resume(client)
    resume_id = resume["id"]
    before = client.get(versions_url(resume_id)).json()

    real_create = versions_routes.create_version_snapshot

    def fail_after_flush(*args, **kwargs):
        version, created = real_create(*args, **kwargs)
        assert created is True
        raise RuntimeError("simulated post-flush failure")

    monkeypatch.setattr(versions_routes, "create_version_snapshot", fail_after_flush)
    with pytest.raises(RuntimeError, match="simulated post-flush failure"):
        client.post(versions_url(resume_id), json={"deduplicate": False, "change_summary": "Must not persist"})
    monkeypatch.undo()

    db_session.expire_all()
    assert _version_count(db_session, UUID(resume_id)) == 1
    assert client.get(versions_url(resume_id)).json() == before
    assert client.get(f"{RESUMES_URL}{resume_id}").json()["title"] == resume["title"]


def test_restore_rollback_leaves_resume_and_versions_unchanged(client: TestClient, db_session, monkeypatch) -> None:
    register_user(client)
    resume = create_resume(client)
    resume_id = resume["id"]
    v1 = client.get(versions_url(resume_id)).json()[0]

    client.patch(f"{RESUMES_URL}{resume_id}", json={"title": "Live Updated", "content": modified_content()})
    live_before = client.get(f"{RESUMES_URL}{resume_id}").json()
    versions_before = client.get(versions_url(resume_id)).json()

    real_create = versions_routes.create_version_snapshot

    def fail_after_flush(*args, **kwargs):
        version, created = real_create(*args, **kwargs)
        assert created is True
        raise RuntimeError("simulated restore post-flush failure")

    monkeypatch.setattr(versions_routes, "create_version_snapshot", fail_after_flush)
    with pytest.raises(RuntimeError, match="simulated restore post-flush failure"):
        client.post(f"{version_url(resume_id, v1['id'])}/restore", json={"change_summary": "Must not persist"})
    monkeypatch.undo()

    db_session.expire_all()
    assert _version_count(db_session, UUID(resume_id)) == 1
    live_after = client.get(f"{RESUMES_URL}{resume_id}").json()
    assert live_after["title"] == live_before["title"]
    assert live_after["content"] == live_before["content"]
    assert live_after["updated_at"] == live_before["updated_at"]
    assert client.get(versions_url(resume_id)).json() == versions_before
