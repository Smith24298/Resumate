from uuid import uuid4

from sqlalchemy import select

from app.modules.auth.models import RefreshToken

PASSWORD = "StrongPassword123!"
NEW_PASSWORD = "NewStrongPassword456!"
CHANGE_URL = "/api/v1/users/me/change-password"


def register_user(client):
    email = f"password-{uuid4().hex}@example.com"
    response = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Password User", "email": email, "password": PASSWORD},
    )
    assert response.status_code == 201
    return response.json()


def test_change_password_success_and_requires_reauthentication(client, db_session):
    user = register_user(client)

    response = client.post(
        CHANGE_URL,
        json={
            "current_password": PASSWORD,
            "new_password": NEW_PASSWORD,
        },
    )

    assert response.status_code == 200
    assert response.json()["reauthentication_required"] is True
    assert client.cookies.get("access_token") is None
    assert client.cookies.get("refresh_token") is None

    # Every refresh token for the user is revoked, not only the current family.
    active_tokens = db_session.scalars(
        select(RefreshToken).where(
            RefreshToken.user_id == user["id"],
            RefreshToken.revoked_at.is_(None),
        )
    ).all()
    assert active_tokens == []

    old_login = client.post(
        "/api/v1/auth/login",
        json={"email": user["email"], "password": PASSWORD},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/v1/auth/login",
        json={"email": user["email"], "password": NEW_PASSWORD},
    )
    assert new_login.status_code == 200


def test_change_password_rejects_wrong_current_password(client):
    register_user(client)

    response = client.post(
        CHANGE_URL,
        json={
            "current_password": "WrongPassword123!",
            "new_password": NEW_PASSWORD,
        },
    )

    assert response.status_code == 400
    assert "Current password" in response.json()["detail"]


def test_change_password_rejects_same_password(client):
    register_user(client)

    response = client.post(
        CHANGE_URL,
        json={
            "current_password": PASSWORD,
            "new_password": PASSWORD,
        },
    )

    assert response.status_code == 400
    assert "different" in response.json()["detail"]


def test_change_password_rejects_weak_password(client):
    register_user(client)

    response = client.post(
        CHANGE_URL,
        json={
            "current_password": PASSWORD,
            "new_password": "weakpassword",
        },
    )

    assert response.status_code == 422


def test_change_password_requires_authentication(client):
    response = client.post(
        CHANGE_URL,
        json={"current_password": PASSWORD, "new_password": NEW_PASSWORD},
    )

    assert response.status_code == 401


def test_change_password_rejects_cross_origin(client):
    register_user(client)

    response = client.post(
        CHANGE_URL,
        json={"current_password": PASSWORD, "new_password": NEW_PASSWORD},
        headers={"origin": "https://evil.example"},
    )

    assert response.status_code == 403
