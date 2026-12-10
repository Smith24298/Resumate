from uuid import UUID, uuid4

from app.modules.users.models import User

RESUMES_URL = "/api/v1/resumes/"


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
        json={
            "title": title,
            "content": valid_content(),
        },
    )


# --------------------------------------------------
# AUTHENTICATION
# --------------------------------------------------


def test_create_resume_requires_authentication(client):
    response = client.post(
        RESUMES_URL,
        json={
            "title": "My Resume",
            "content": valid_content(),
        },
    )

    assert response.status_code == 401


def test_get_resumes_requires_authentication(client):
    response = client.get(RESUMES_URL)

    assert response.status_code == 401


def test_get_single_resume_requires_authentication(client):
    response = client.get(f"{RESUMES_URL}{uuid4()}")

    assert response.status_code == 401


def test_update_resume_requires_authentication(client):
    response = client.patch(
        f"{RESUMES_URL}{uuid4()}",
        json={"title": "Updated"},
    )

    assert response.status_code == 401


def test_delete_resume_requires_authentication(client):
    response = client.delete(f"{RESUMES_URL}{uuid4()}")

    assert response.status_code == 401


def test_inactive_user_cannot_access_resumes(client, db_session):
    registered = register_user(client)

    user = db_session.get(User, UUID(registered.json()["id"]))
    assert user is not None

    user.is_active = False
    db_session.flush()

    response = client.get(RESUMES_URL)

    assert response.status_code == 403


# --------------------------------------------------
# CREATE
# --------------------------------------------------


def test_create_resume_success(client):
    register_user(client)

    response = create_resume(client)

    assert response.status_code == 201

    data = response.json()

    assert data["title"] == "My Resume"
    assert data["content"] == valid_content()
    assert "id" in data
    assert "user_id" in data
    assert "created_at" in data
    assert "updated_at" in data

    UUID(data["id"])
    UUID(data["user_id"])


def test_create_resume_assigns_authenticated_user(client):
    registered = register_user(client)

    response = create_resume(client)

    assert response.status_code == 201
    assert response.json()["user_id"] == registered.json()["id"]


def test_create_resume_rejects_missing_title(client):
    register_user(client)

    response = client.post(
        RESUMES_URL,
        json={"content": valid_content()},
    )

    assert response.status_code == 422


def test_create_resume_rejects_empty_content(client):
    register_user(client)

    response = client.post(
        RESUMES_URL,
        json={
            "title": "My Resume",
            "content": {},
        },
    )

    assert response.status_code == 422


# --------------------------------------------------
# READ
# --------------------------------------------------


def test_get_user_resumes_success(client):
    register_user(client)

    first = create_resume(client, "Resume One")
    second = create_resume(client, "Resume Two")

    assert first.status_code == 201
    assert second.status_code == 201

    response = client.get(RESUMES_URL)

    assert response.status_code == 200
    assert len(response.json()) == 2

    titles = {item["title"] for item in response.json()}

    assert titles == {"Resume One", "Resume Two"}


def test_get_user_resumes_returns_empty_list(client):
    register_user(client)

    response = client.get(RESUMES_URL)

    assert response.status_code == 200
    assert response.json() == []


def test_get_single_resume_success(client):
    register_user(client)

    created = create_resume(client)
    resume_id = created.json()["id"]

    response = client.get(f"{RESUMES_URL}{resume_id}")

    assert response.status_code == 200
    assert response.json()["id"] == resume_id


def test_get_nonexistent_resume_returns_404(client):
    register_user(client)

    response = client.get(f"{RESUMES_URL}{uuid4()}")

    assert response.status_code == 404


def test_get_resume_rejects_invalid_uuid(client):
    register_user(client)

    response = client.get(f"{RESUMES_URL}invalid-uuid")

    # UUID-constrained route means invalid IDs do not match resume routes.
    assert response.status_code == 404


# --------------------------------------------------
# UPDATE
# --------------------------------------------------


def test_update_resume_title_only(client):
    register_user(client)

    created = create_resume(client)
    resume_id = created.json()["id"]

    response = client.patch(
        f"{RESUMES_URL}{resume_id}",
        json={"title": "Updated Resume"},
    )

    assert response.status_code == 200
    assert response.json()["title"] == "Updated Resume"
    assert response.json()["content"] == valid_content()


def test_update_resume_content_only(client):
    register_user(client)

    created = create_resume(client)
    resume_id = created.json()["id"]

    new_content = {
        "schemaVersion": 1,
        "meta": {"title": "My Resume"},
        "sections": [],
    }

    response = client.patch(
        f"{RESUMES_URL}{resume_id}",
        json={"content": new_content},
    )

    assert response.status_code == 200
    assert response.json()["content"] == new_content
    assert response.json()["title"] == "My Resume"


def test_update_resume_rejects_empty_payload(client):
    register_user(client)

    created = create_resume(client)

    response = client.patch(
        f"{RESUMES_URL}{created.json()['id']}",
        json={},
    )

    assert response.status_code == 422


def test_update_nonexistent_resume_returns_404(client):
    register_user(client)

    response = client.patch(
        f"{RESUMES_URL}{uuid4()}",
        json={"title": "Updated"},
    )

    assert response.status_code == 404


# --------------------------------------------------
# DELETE
# --------------------------------------------------


def test_delete_resume_success(client):
    register_user(client)

    created = create_resume(client)
    resume_id = created.json()["id"]

    response = client.delete(f"{RESUMES_URL}{resume_id}")

    assert response.status_code == 204
    assert response.content == b""

    get_response = client.get(f"{RESUMES_URL}{resume_id}")

    assert get_response.status_code == 404


def test_delete_nonexistent_resume_returns_404(client):
    register_user(client)

    response = client.delete(f"{RESUMES_URL}{uuid4()}")

    assert response.status_code == 404


# --------------------------------------------------
# OWNERSHIP / MULTI-USER SECURITY
# --------------------------------------------------


def test_user_cannot_access_another_users_resume(client):
    # Register User A.
    register_user(client)
    user_a_access_token = client.cookies.get("access_token")

    # Register User B.
    register_user(client)
    user_b_access_token = client.cookies.get("access_token")

    # User B creates a resume.
    created = create_resume(client, "User B Resume")
    assert created.status_code == 201

    resume_id = created.json()["id"]

    # User A tries to access User B's resume.
    client.cookies.set("access_token", user_a_access_token)

    response = client.get(f"{RESUMES_URL}{resume_id}")

    assert response.status_code == 404

    # User B accesses their own resume.
    client.cookies.set("access_token", user_b_access_token)

    response = client.get(f"{RESUMES_URL}{resume_id}")

    assert response.status_code == 200
    assert response.json()["id"] == resume_id


def test_user_cannot_update_another_users_resume(client):
    register_user(client)
    user_a_access_token = client.cookies.get("access_token")

    register_user(client)
    created = create_resume(client, "User B Resume")

    client.cookies.set("access_token", user_a_access_token)

    response = client.patch(
        f"{RESUMES_URL}{created.json()['id']}",
        json={"title": "Hacked"},
    )

    assert response.status_code == 404


def test_user_cannot_delete_another_users_resume(client):
    register_user(client)
    user_a_access_token = client.cookies.get("access_token")

    register_user(client)
    created = create_resume(client, "User B Resume")

    client.cookies.set("access_token", user_a_access_token)

    response = client.delete(f"{RESUMES_URL}{created.json()['id']}")

    assert response.status_code == 404
