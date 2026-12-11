from uuid import uuid4

PROFILE_URL = "/api/v1/users/me"

PASSWORD = "StrongPassword123!"


def register_user(client, name="Profile User"):
    email = f"profile-{uuid4().hex}@example.com"
    response = client.post(
        "/api/v1/auth/register",
        json={"full_name": name, "email": email, "password": PASSWORD},
    )
    assert response.status_code == 201
    return response.json()


def test_get_profile_requires_authentication(client):
    assert client.get(PROFILE_URL).status_code == 401


def test_get_profile_returns_current_user(client):
    user = register_user(client)

    response = client.get(PROFILE_URL)

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == user["id"]
    assert body["email"] == user["email"]
    assert body["full_name"] == "Profile User"
    assert "created_at" in body
    assert "updated_at" in body
    assert "hashed_password" not in body


def test_update_profile_full_name(client):
    register_user(client)

    response = client.patch(PROFILE_URL, json={"full_name": "  Updated Name  "})

    assert response.status_code == 200
    assert response.json()["full_name"] == "Updated Name"
    assert client.get(PROFILE_URL).json()["full_name"] == "Updated Name"


def test_update_profile_rejects_unknown_or_protected_fields(client):
    register_user(client)

    response = client.patch(
        PROFILE_URL,
        json={"full_name": "Updated", "email": "attacker@example.com"},
    )

    assert response.status_code == 422


def test_update_profile_rejects_invalid_names(client):
    register_user(client)

    for name in ("", " ", "a"):
        response = client.patch(PROFILE_URL, json={"full_name": name})
        assert response.status_code == 422


def test_update_profile_requires_authentication(client):
    response = client.patch(PROFILE_URL, json={"full_name": "Updated"})

    assert response.status_code == 401


def test_update_profile_rejects_cross_origin(client):
    register_user(client)

    response = client.patch(
        PROFILE_URL,
        json={"full_name": "Updated"},
        headers={"origin": "https://evil.example"},
    )

    assert response.status_code == 403
