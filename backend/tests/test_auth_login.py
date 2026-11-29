from http.cookies import SimpleCookie

import pytest
from sqlalchemy import select

from app.core.config import settings
from app.modules.auth.models import RefreshToken
from app.modules.auth.refresh_tokens import hash_refresh_token


def register_test_user(client):
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Test User",
            "email": "smith@example.com",
            "password": "StrongPassword123!",
        },
    )

    assert response.status_code == 201


def test_login_success(client, db_session):
    register_test_user(client)

    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "smith@example.com",
            "password": "StrongPassword123!",
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["email"] == "smith@example.com"
    assert data["full_name"] == "Test User"
    assert "id" in data

    # Tokens and password hashes must never appear in the response body.
    assert "access_token" not in data
    assert "refresh_token" not in data
    assert "hashed_password" not in data

    # Both tokens must be delivered through cookies.
    assert "access_token" in response.cookies
    assert "refresh_token" in response.cookies

    # Verify cookie security attributes.
    cookie_headers = response.headers.get_list("set-cookie")

    cookies = SimpleCookie()
    for header in cookie_headers:
        cookies.load(header)

    assert cookies["access_token"]["httponly"]
    assert cookies["refresh_token"]["httponly"]

    assert cookies["access_token"]["samesite"] == "lax"
    assert cookies["refresh_token"]["samesite"] == "lax"
    assert bool(cookies["access_token"]["secure"]) == (settings.APP_ENV == "production")
    assert bool(cookies["refresh_token"]["secure"]) == (
        settings.APP_ENV == "production"
    )

    # Both cookie paths are shared with the logout deletion path.
    assert cookies["refresh_token"]["path"] == "/"
    assert cookies["access_token"]["path"] == "/"
    assert not cookies["refresh_token"]["domain"]
    assert not cookies["access_token"]["domain"]
    assert int(cookies["access_token"]["max-age"]) == (
        settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
    )
    assert int(cookies["refresh_token"]["max-age"]) == (
        settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60
    )

    # Verify that only the hash is stored in the database.
    raw_refresh_token = response.cookies["refresh_token"]

    stored_token = db_session.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(raw_refresh_token)
        )
    )

    assert stored_token is not None
    assert stored_token.token_hash != raw_refresh_token
    assert stored_token.revoked_at is None


def test_login_cookies_are_secure_in_production(client, monkeypatch):
    monkeypatch.setattr(settings, "APP_ENV", "production")
    register_test_user(client)

    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "smith@example.com",
            "password": "StrongPassword123!",
        },
    )

    cookies = SimpleCookie()
    for header in response.headers.get_list("set-cookie"):
        cookies.load(header)

    assert response.status_code == 200
    assert cookies["access_token"]["secure"]
    assert cookies["refresh_token"]["secure"]


def test_login_rejects_wrong_password(client):
    register_test_user(client)

    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "smith@example.com",
            "password": "WrongPassword123!",
        },
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"
    assert "access_token" not in response.cookies
    assert "refresh_token" not in response.cookies


def test_login_rejects_unknown_email(client):
    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "unknown@example.com",
            "password": "StrongPassword123!",
        },
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"
    assert "access_token" not in response.cookies
    assert "refresh_token" not in response.cookies


def test_login_normalizes_email(client):
    register_test_user(client)

    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "  SMITH@EXAMPLE.COM  ",
            "password": "StrongPassword123!",
        },
    )

    assert response.status_code == 200
    assert response.json()["email"] == "smith@example.com"


def test_login_rejects_missing_fields(client):
    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "smith@example.com",
        },
    )

    assert response.status_code == 422


@pytest.mark.parametrize(
    "password",
    ["WrongPassword123!", "NoSuchPassword123!"],
)
def test_failed_login_does_not_create_refresh_token(client, db_session, password):
    register_test_user(client)

    before_count = len(db_session.scalars(select(RefreshToken)).all())
    email = (
        "smith@example.com" if password.startswith("Wrong") else "missing@example.com"
    )
    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )

    assert response.status_code == 401
    # Other test suites may have left refresh-token rows in the shared test
    # database; a failed login must not add another one.
    assert len(db_session.scalars(select(RefreshToken)).all()) == before_count


def test_failed_login_uses_same_error_for_unknown_email_and_bad_password(client):
    register_test_user(client)

    wrong_password = client.post(
        "/api/v1/auth/login",
        json={
            "email": "smith@example.com",
            "password": "WrongPassword123!",
        },
    )
    unknown_email = client.post(
        "/api/v1/auth/login",
        json={
            "email": "missing@example.com",
            "password": "WrongPassword123!",
        },
    )

    assert wrong_password.status_code == unknown_email.status_code == 401
    assert wrong_password.json() == unknown_email.json()
