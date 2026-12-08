from uuid import uuid4

PREFERENCES_URL = "/api/v1/users/me/preferences"
PASSWORD = "StrongPassword123!"


def register_user(client):
    email = f"preferences-{uuid4().hex}@example.com"
    response = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Preferences User", "email": email, "password": PASSWORD},
    )
    assert response.status_code == 201
    return response.json()


def test_preferences_default_to_system(client):
    register_user(client)

    response = client.get(PREFERENCES_URL)

    assert response.status_code == 200
    assert response.json() == {"theme": "system"}


def test_update_preferences_persists_theme(client):
    register_user(client)

    for theme in ("dark", "light", "system"):
        response = client.patch(PREFERENCES_URL, json={"theme": theme})

        assert response.status_code == 200
        assert response.json() == {"theme": theme}
        assert client.get(PREFERENCES_URL).json() == {"theme": theme}


def test_update_preferences_rejects_unknown_theme(client):
    register_user(client)

    response = client.patch(PREFERENCES_URL, json={"theme": "midnight"})

    assert response.status_code == 422


def test_update_preferences_rejects_extra_fields(client):
    register_user(client)

    response = client.patch(
        PREFERENCES_URL,
        json={"theme": "dark", "accent": "#000000"},
    )

    assert response.status_code == 422


def test_preferences_require_authentication(client):
    assert client.get(PREFERENCES_URL).status_code == 401
    assert client.patch(PREFERENCES_URL, json={"theme": "dark"}).status_code == 401


def test_update_preferences_rejects_cross_origin(client):
    register_user(client)

    response = client.patch(
        PREFERENCES_URL,
        json={"theme": "dark"},
        headers={"origin": "https://evil.example"},
    )

    assert response.status_code == 403
