"""Integration tests for the sharing module.

Exercises the real FastAPI app against a real PostgreSQL test database.
Authentication uses HttpOnly cookies. Public routes exercise token-based access
without authentication.
"""

from __future__ import annotations

from copy import deepcopy
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from app.modules.sharing.models import ShareLink
from app.modules.sharing.schemas import DEFAULT_SHARE_EXPIRY_DAYS

RESUMES_URL = "/api/v1/resumes/"
REGISTER_URL = "/api/v1/auth/register"
SHARES_URL = "/api/v1/resumes/"
PUBLIC_URL = "/api/v1/public/shares/"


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
                "id": "header",
                "preset": "personal-info",
                "shape": "header",
                "title": "Personal Info",
                "visible": True,
                "data": {
                    "fullName": "Jane Doe",
                    "headline": "Software Engineer",
                    "email": "jane@example.com",
                    "phone": "+1 555 000 1111",
                    "location": "Toronto, CA",
                    "links": [],
                },
            },
            {
                "id": "summary",
                "preset": "summary",
                "shape": "richtext",
                "title": "Summary",
                "visible": True,
                "data": {
                    "body": {
                        "type": "doc",
                        "content": [{"type": "paragraph", "content": [{"type": "text", "text": "Experienced engineer."}]}],
                    }
                },
            },
        ],
    }


def modified_content():
    content = deepcopy(valid_content())
    content["sections"][1]["data"]["body"]["content"][0]["content"][0]["text"] = "Senior engineer with 10 years experience."
    return content


def register_user(client, email=None):
    email = email or f"{uuid4().hex}@example.com"
    response = client.post(
        REGISTER_URL,
        json={
            "full_name": "Share Test User",
            "email": email,
            "password": "StrongPassword123!",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def create_resume(client, user_id, title="My Resume"):
    response = client.post(
        RESUMES_URL,
        json={"title": title, "content": valid_content()},
    )
    assert response.status_code == 201, response.text
    return response.json()


def create_share(client, resume_id, role="reader", label="Test share", expires_in_hours=None, version_id=None, allow_download_pdf=False):
    payload = {
        "role": role,
        "label": label,
        "allow_download_pdf": allow_download_pdf,
    }
    if expires_in_hours is not None:
        payload["expires_in_hours"] = expires_in_hours
    if version_id is not None:
        payload["version_id"] = version_id
    response = client.post(f"{SHARES_URL}{resume_id}/shares", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


# --------------------------------------------------
# AUTHENTICATION
# --------------------------------------------------


def test_share_endpoints_require_authentication(client):
    resume_id = uuid4()
    assert client.post(f"{SHARES_URL}{resume_id}/shares", json={}).status_code == 401
    assert client.get(f"{SHARES_URL}{resume_id}/shares").status_code == 401
    assert client.get(f"/api/v1/shares/{uuid4()}").status_code == 401
    assert client.patch(f"/api/v1/shares/{uuid4()}", json={"label": "x"}).status_code == 401
    assert client.post(f"/api/v1/shares/{uuid4()}/revoke").status_code == 401
    assert client.delete(f"/api/v1/shares/{uuid4()}").status_code == 401


# --------------------------------------------------
# SHARE CREATION (OWNER)
# --------------------------------------------------


def test_create_share_returns_token_and_path(client, db_session):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    resume_id = resume["id"]

    data = create_share(client, resume_id, role="reviewer", label="My review link", expires_in_hours=48, allow_download_pdf=True)

    assert data["role"] == "reviewer"
    assert data["label"] == "My review link"
    assert data["allow_download_pdf"] is True
    assert data["token"] is not None
    assert len(data["token"]) >= 20
    assert data["share_path"] == f"/share/{data['token']}"
    assert data["is_active"] is True
    assert data["expires_at"] is not None
    # Raw token must NOT be in the database.
    share = db_session.get(ShareLink, UUID(data["id"]))
    assert share is not None
    assert share.token_hash != data["token"]


def test_create_share_default_expiration(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"])
    assert data["expires_at"] is not None
    expires = datetime.fromisoformat(data["expires_at"].replace("Z", "+00:00"))
    expected = datetime.now(UTC) + timedelta(days=DEFAULT_SHARE_EXPIRY_DAYS)
    # Within a minute of default.
    assert abs((expires - expected).total_seconds()) < 60


def test_create_share_with_pinned_version(client, db_session):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    resume_id = resume["id"]

    # Get the initial version (seeded on resume creation).
    versions = client.get(f"{SHARES_URL}{resume_id}/versions").json()
    v1 = versions[0]

    data = create_share(client, resume_id, version_id=v1["id"], label="Pinned")
    assert data["pinned"] is True
    assert data["pinned_version_number"] == 1
    assert data["version_id"] == v1["id"]


def test_create_share_invalid_version_returns_404(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    response = client.post(
        f"{SHARES_URL}{resume['id']}/shares",
        json={"version_id": str(uuid4())},
    )
    assert response.status_code == 404, response.text


def test_create_share_cross_user_returns_404(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    # Switch to another user.
    client.cookies.clear()
    register_user(client)
    response = client.post(f"{SHARES_URL}{resume['id']}/shares", json={})
    assert response.status_code == 404


# --------------------------------------------------
# SHARE LISTING
# --------------------------------------------------


def test_list_shares_for_resume(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    resume_id = resume["id"]

    create_share(client, resume_id, label="First")
    create_share(client, resume_id, label="Second")

    response = client.get(f"{SHARES_URL}{resume_id}/shares")
    assert response.status_code == 200
    shares = response.json()
    assert len(shares) == 2
    labels = [s["label"] for s in shares]
    assert "First" in labels
    assert "Second" in labels


def test_list_shares_cross_user(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    create_share(client, resume["id"])

    client.cookies.clear()
    register_user(client)
    response = client.get(f"{SHARES_URL}{resume['id']}/shares")
    assert response.status_code == 404


# --------------------------------------------------
# SHARE MANAGEMENT
# --------------------------------------------------


def test_get_share_detail(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"], label="Detail share")

    response = client.get(f"/api/v1/shares/{data['id']}")
    assert response.status_code == 200
    detail = response.json()
    assert detail["id"] == data["id"]
    assert detail["label"] == "Detail share"
    assert detail["role"] == "reader"


def test_update_share(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"])

    response = client.patch(
        f"/api/v1/shares/{data['id']}",
        json={"label": "Updated label", "role": "reviewer", "allow_download_pdf": True},
    )
    assert response.status_code == 200
    updated = response.json()
    assert updated["label"] == "Updated label"
    assert updated["role"] == "reviewer"
    assert updated["allow_download_pdf"] is True


def test_update_share_requires_at_least_one_field(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"])

    response = client.patch(f"/api/v1/shares/{data['id']}", json={})
    assert response.status_code == 422


def test_revoke_share(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"])

    response = client.post(f"/api/v1/shares/{data['id']}/revoke")
    assert response.status_code == 200
    revoked = response.json()
    assert revoked["revoked_at"] is not None
    assert revoked["is_active"] is False


def test_delete_share(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"])

    response = client.delete(f"/api/v1/shares/{data['id']}")
    assert response.status_code == 204

    # Share is revoked (soft delete semantics).
    response = client.get(f"/api/v1/shares/{data['id']}")
    assert response.status_code == 200
    assert response.json()["revoked_at"] is not None


def test_share_management_cross_user(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"])

    client.cookies.clear()
    register_user(client)
    assert client.get(f"/api/v1/shares/{data['id']}").status_code == 404
    assert client.patch(f"/api/v1/shares/{data['id']}", json={"label": "x"}).status_code == 404
    assert client.post(f"/api/v1/shares/{data['id']}/revoke").status_code == 404
    assert client.delete(f"/api/v1/shares/{data['id']}").status_code == 404


# --------------------------------------------------
# PUBLIC SHARE RESOLUTION
# --------------------------------------------------


def test_public_resolve_valid_token(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"], label="Public share")

    response = client.get(f"{PUBLIC_URL}{data['token']}")
    assert response.status_code == 200, response.text
    view = response.json()
    assert view["share_id"] == data["id"]
    assert view["role"] == "reader"
    assert view["label"] == "Public share"
    assert view["title"] == "My Resume"
    assert "content" in view
    assert view["owner_display_name"] == "Share Test User"
    assert view["pinned"] is False


def test_public_resolve_pinned_share(client, db_session):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    resume_id = resume["id"]

    versions = client.get(f"{SHARES_URL}{resume_id}/versions").json()
    v1 = versions[0]

    data = create_share(client, resume_id, version_id=v1["id"], label="Pinned share")

    # Modify the live resume.
    client.patch(f"{SHARES_URL}{resume_id}", json={"content": modified_content()})

    response = client.get(f"{PUBLIC_URL}{data['token']}")
    assert response.status_code == 200
    view = response.json()
    assert view["pinned"] is True
    assert view["version_number"] == 1
    assert view["title"] == "My Resume"  # pinned title, not live title


def test_public_resolve_invalid_token_format(client):
    response = client.get(f"{PUBLIC_URL}not-a-valid-token!")
    assert response.status_code == 404


def test_public_resolve_unknown_token(client):
    response = client.get(f"{PUBLIC_URL}{uuid4().hex}")
    assert response.status_code == 404


def test_public_resolve_expired_token(client, db_session):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    # Create share with expires_in_hours, then manually expire in DB.
    data = create_share(client, resume["id"], expires_in_hours=1)
    share = db_session.get(ShareLink, UUID(data["id"]))
    share.expires_at = datetime.now(UTC) - timedelta(hours=1)
    db_session.commit()

    response = client.get(f"{PUBLIC_URL}{data['token']}")
    assert response.status_code == 410, response.text


def test_public_resolve_revoked_token(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"])

    client.post(f"/api/v1/shares/{data['id']}/revoke")

    response = client.get(f"{PUBLIC_URL}{data['token']}")
    assert response.status_code == 410, response.text


# --------------------------------------------------
# PUBLIC READER PERMISSIONS (cannot comment/suggest)
# --------------------------------------------------


def test_public_reader_cannot_comment(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"], role="reader")

    response = client.post(
        f"{PUBLIC_URL}{data['token']}/comments",
        json={"body": "Nice resume!", "author_name": "Reviewer"},
    )
    assert response.status_code == 403, response.text


def test_public_reader_cannot_suggest(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"], role="reader")

    response = client.post(
        f"{PUBLIC_URL}{data['token']}/suggestions",
        json={
            "section_id": "summary",
            "original_text": "Experienced engineer.",
            "proposed_text": "Senior engineer.",
        },
    )
    assert response.status_code == 403, response.text


def test_public_reader_cannot_download_pdf_without_permission(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"], allow_download_pdf=False)

    response = client.get(f"{PUBLIC_URL}{data['token']}/download/pdf")
    assert response.status_code == 403, response.text


# --------------------------------------------------
# PUBLIC REVIEWER PERMISSIONS
# --------------------------------------------------


def test_public_reviewer_can_comment(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"], role="reviewer")

    response = client.post(
        f"{PUBLIC_URL}{data['token']}/comments",
        json={"body": "Great work!", "author_name": "Alex Reviewer", "section_id": "summary"},
    )
    assert response.status_code == 201, response.text
    comment = response.json()
    assert comment["body"] == "Great work!"
    assert comment["author_name"] == "Alex Reviewer"
    assert comment["section_id"] == "summary"
    assert comment["is_owner_author"] is False
    assert comment["resolved"] is False


def test_public_reviewer_cannot_comment_empty_body(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"], role="reviewer")

    response = client.post(
        f"{PUBLIC_URL}{data['token']}/comments",
        json={"body": "   ", "author_name": "Alex"},
    )
    assert response.status_code == 422, response.text


def test_public_reviewer_can_suggest(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"], role="reviewer")

    response = client.post(
        f"{PUBLIC_URL}{data['token']}/suggestions",
        json={
            "section_id": "summary",
            "original_text": "Experienced engineer.",
            "proposed_text": "Senior engineer.",
            "rationale": "More accurate description.",
        },
    )
    assert response.status_code == 201, response.text
    suggestion = response.json()
    assert suggestion["original_text"] == "Experienced engineer."
    assert suggestion["proposed_text"] == "Senior engineer."
    assert suggestion["status"] == "pending"
    assert suggestion["applied_version_id"] is None


def test_public_reviewer_suggest_original_text_not_found(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"], role="reviewer")

    response = client.post(
        f"{PUBLIC_URL}{data['token']}/suggestions",
        json={
            "section_id": "summary",
            "original_text": "Nonexistent text.",
            "proposed_text": "New text.",
        },
    )
    assert response.status_code == 422, response.text


def test_public_reviewer_suggest_same_text(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"], role="reviewer")

    response = client.post(
        f"{PUBLIC_URL}{data['token']}/suggestions",
        json={
            "section_id": "summary",
            "original_text": "Experienced engineer.",
            "proposed_text": "Experienced engineer.",
        },
    )
    assert response.status_code == 422, response.text


def test_public_reviewer_cannot_download_pdf_without_permission(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"], role="reviewer", allow_download_pdf=False)

    response = client.get(f"{PUBLIC_URL}{data['token']}/download/pdf")
    assert response.status_code == 403, response.text


# --------------------------------------------------
# OWNER COMMENTS
# --------------------------------------------------


def test_owner_create_comment(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"], role="reviewer")

    response = client.post(
        f"/api/v1/shares/{data['id']}/comments",
        json={"body": "Thanks for the feedback.", "section_id": "summary"},
    )
    assert response.status_code == 201, response.text
    comment = response.json()
    assert comment["is_owner_author"] is True
    assert comment["author_name"] == "Share Test User"


def test_owner_resolve_comment(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"], role="reviewer")

    # Add a public comment first.
    client.post(
        f"{PUBLIC_URL}{data['token']}/comments",
        json={"body": "Great work!", "author_name": "Alex"},
    )
    comments = client.get(f"{PUBLIC_URL}{data['token']}").json()["comments"]
    comment_id = comments[0]["id"]

    response = client.post(
        f"/api/v1/shares/comments/{comment_id}/resolve",
        json={"resolved": True},
    )
    assert response.status_code == 200
    assert response.json()["resolved"] is True


def test_owner_delete_comment(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"], role="reviewer")

    response = client.post(
        f"/api/v1/shares/{data['id']}/comments",
        json={"body": "Owner comment.", "section_id": "summary"},
    )
    comment_id = response.json()["id"]

    response = client.delete(f"/api/v1/shares/comments/{comment_id}")
    assert response.status_code == 204


# --------------------------------------------------
# SUGGESTION APPROVAL / REJECTION
# --------------------------------------------------


def test_owner_approve_suggestion_applies_and_creates_version(client, db_session):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    resume_id = resume["id"]
    data = create_share(client, resume_id, role="reviewer")

    # Reviewer submits a suggestion.
    client.post(
        f"{PUBLIC_URL}{data['token']}/suggestions",
        json={
            "section_id": "summary",
            "original_text": "Experienced engineer.",
            "proposed_text": "Senior engineer.",
            "rationale": "More accurate.",
        },
    )
    suggestions = client.get(f"{PUBLIC_URL}{data['token']}").json()["suggestions"]
    suggestion_id = suggestions[0]["id"]

    # Owner approves.
    response = client.post(
        f"/api/v1/shares/suggestions/{suggestion_id}/approve",
        json={"review_note": "Looks good", "apply": True},
    )
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["applied"] is True
    assert result["suggestion"]["status"] == "approved"
    assert result["version_id"] is not None

    # Verify resume content changed.
    updated_resume = client.get(f"{SHARES_URL}{resume_id}").json()
    assert "Senior engineer." in str(updated_resume["content"])

    # Verify a new version was created.
    versions = client.get(f"{SHARES_URL}{resume_id}/versions").json()
    version_numbers = [v["version_number"] for v in versions]
    assert 2 in version_numbers  # v1 seeded + v2 from approval


def test_owner_reject_suggestion(client, db_session):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    resume_id = resume["id"]
    data = create_share(client, resume_id, role="reviewer")

    client.post(
        f"{PUBLIC_URL}{data['token']}/suggestions",
        json={
            "section_id": "summary",
            "original_text": "Experienced engineer.",
            "proposed_text": "Senior engineer.",
        },
    )
    suggestions = client.get(f"{PUBLIC_URL}{data['token']}").json()["suggestions"]
    suggestion_id = suggestions[0]["id"]

    response = client.post(
        f"/api/v1/shares/suggestions/{suggestion_id}/reject",
        json={"review_note": "Not accurate."},
    )
    assert response.status_code == 200
    assert response.json()["status"] == "rejected"

    # Resume content must remain unchanged.
    updated_resume = client.get(f"{SHARES_URL}{resume_id}").json()
    assert "Experienced engineer." in str(updated_resume["content"])
    assert "Senior engineer." not in str(updated_resume["content"])


def test_owner_approve_stale_suggestion_returns_409(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    resume_id = resume["id"]
    data = create_share(client, resume_id, role="reviewer")

    # Reviewer submits a suggestion against current content.
    client.post(
        f"{PUBLIC_URL}{data['token']}/suggestions",
        json={
            "section_id": "summary",
            "original_text": "Experienced engineer.",
            "proposed_text": "Senior engineer.",
        },
    )
    suggestions = client.get(f"{PUBLIC_URL}{data['token']}").json()["suggestions"]
    suggestion_id = suggestions[0]["id"]

    # Change the resume content so the suggestion's original text no longer matches.
    client.patch(f"{SHARES_URL}{resume_id}", json={"content": modified_content()})

    # Approval should fail because original text no longer matches.
    response = client.post(
        f"/api/v1/shares/suggestions/{suggestion_id}/approve",
        json={"review_note": "", "apply": True},
    )
    assert response.status_code == 409, response.text


def test_approve_already_reviewed_suggestion_returns_409(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"], role="reviewer")

    client.post(
        f"{PUBLIC_URL}{data['token']}/suggestions",
        json={
            "section_id": "summary",
            "original_text": "Experienced engineer.",
            "proposed_text": "Senior engineer.",
        },
    )
    suggestions = client.get(f"{PUBLIC_URL}{data['token']}").json()["suggestions"]
    suggestion_id = suggestions[0]["id"]

    client.post(
        f"/api/v1/shares/suggestions/{suggestion_id}/approve",
        json={"apply": True},
    )
    # Second approval attempt.
    response = client.post(
        f"/api/v1/shares/suggestions/{suggestion_id}/approve",
        json={"apply": True},
    )
    assert response.status_code == 409


def test_suggestion_approval_cross_user_returns_404(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"], role="reviewer")

    client.post(
        f"{PUBLIC_URL}{data['token']}/suggestions",
        json={
            "section_id": "summary",
            "original_text": "Experienced engineer.",
            "proposed_text": "Senior engineer.",
        },
    )
    suggestions = client.get(f"{PUBLIC_URL}{data['token']}").json()["suggestions"]
    suggestion_id = suggestions[0]["id"]

    client.cookies.clear()
    register_user(client)
    response = client.post(
        f"/api/v1/shares/suggestions/{suggestion_id}/approve",
        json={"apply": True},
    )
    assert response.status_code == 404


# --------------------------------------------------
# REVIEW BUNDLE
# --------------------------------------------------


def test_review_bundle(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    resume_id = resume["id"]
    data = create_share(client, resume_id, role="reviewer")

    # Add a comment and suggestion.
    client.post(
        f"{PUBLIC_URL}{data['token']}/comments",
        json={"body": "Feedback.", "author_name": "Alex"},
    )
    client.post(
        f"{PUBLIC_URL}{data['token']}/suggestions",
        json={
            "section_id": "summary",
            "original_text": "Experienced engineer.",
            "proposed_text": "Senior engineer.",
        },
    )

    response = client.get(f"{SHARES_URL}{resume_id}/review")
    assert response.status_code == 200
    bundle = response.json()
    assert bundle["counts"]["total_comments"] == 1
    assert bundle["counts"]["unresolved_comments"] == 1
    assert bundle["counts"]["pending_suggestions"] == 1
    assert len(bundle["shares"]) == 1


# --------------------------------------------------
# RATE LIMITING
# --------------------------------------------------


def test_public_rate_limiting(client):
    user_id = register_user(client)
    resume = create_resume(client, user_id)
    data = create_share(client, resume["id"])

    # Make many rapid requests to trigger rate limit.
    for _ in range(65):
        response = client.get(f"{PUBLIC_URL}{data['token']}")
    # At least one should be rate limited (429).
    statuses = set()
    for _ in range(10):
        response = client.get(f"{PUBLIC_URL}{data['token']}")
        statuses.add(response.status_code)
    assert 429 in statuses, statuses
