from http.cookies import SimpleCookie

from sqlalchemy import select

from app.modules.auth.models import RefreshToken
from app.modules.auth.refresh_tokens import hash_refresh_token


def register_and_login(client):
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Logout User",
            "email": "logout@example.com",
            "password": "StrongPassword123!",
        },
    )

    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "logout@example.com",
            "password": "StrongPassword123!",
        },
    )

    assert response.status_code == 200
    return response


def test_logout_revokes_token_family_and_clears_cookies(client, db_session):
    login_response = register_and_login(client)
    raw_token = login_response.cookies["refresh_token"]

    client.cookies.clear()
    client.cookies.set("refresh_token", raw_token)
    response = client.post("/api/v1/auth/logout")

    assert response.status_code == 200
    assert response.json()["message"] == "Logged out successfully"

    token_record = db_session.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(raw_token)
        )
    )

    assert token_record is not None
    assert token_record.revoked_at is not None

    cookie_headers = response.headers.get_list("set-cookie")

    cookies = SimpleCookie()
    for header in cookie_headers:
        cookies.load(header)

    for cookie_name in ("access_token", "refresh_token"):
        cookie = cookies[cookie_name]
        assert cookie["max-age"] == "0"
        assert cookie["path"] == "/"
        assert cookie["httponly"]
        assert cookie["samesite"] == "lax"


def test_logout_clears_cookies_with_environment_secure_flag(client, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "APP_ENV", "production")
    response = client.post("/api/v1/auth/logout")

    cookies = SimpleCookie()
    for header in response.headers.get_list("set-cookie"):
        cookies.load(header)

    assert response.status_code == 200
    assert cookies["access_token"]["secure"]
    assert cookies["refresh_token"]["secure"]


def test_logout_without_cookie_succeeds(client):
    response = client.post("/api/v1/auth/logout")

    assert response.status_code == 200
    assert response.json()["message"] == "Logged out successfully"


def test_logout_with_unknown_token_succeeds(client):
    client.cookies.set("refresh_token", "unknown-token")

    response = client.post("/api/v1/auth/logout")

    assert response.status_code == 200
    assert response.json()["message"] == "Logged out successfully"
