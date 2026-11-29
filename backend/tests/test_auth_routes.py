from http.cookies import SimpleCookie
from uuid import uuid4

import pytest
from sqlalchemy import select

from app.core.config import settings
from app.modules.auth.security import verify_password
from app.modules.users.models import User

REGISTER_URL = "/api/v1/auth/register"


def valid_payload():
    return {
        "full_name": "Smith Faldu",
        "email": f"smith-{uuid4().hex}@example.com",
        "password": "StrongPassword123!",
    }


# -------------------------
# Positive tests
# -------------------------


def test_register_success(client):
    payload = valid_payload()

    response = client.post(REGISTER_URL, json=payload)

    assert response.status_code == 201

    data = response.json()

    assert data["email"] == payload["email"]
    assert data["full_name"] == payload["full_name"]
    assert "id" in data


def test_register_sets_auth_cookies_and_authenticates(client):
    response = client.post(REGISTER_URL, json=valid_payload())

    assert response.status_code == 201
    assert "access_token" in response.cookies
    assert "refresh_token" in response.cookies

    cookies = SimpleCookie()
    for header in response.headers.get_list("set-cookie"):
        cookies.load(header)

    for name in ("access_token", "refresh_token"):
        assert cookies[name]["httponly"]
        assert cookies[name]["samesite"] == "lax"
        assert bool(cookies[name]["secure"]) == (settings.APP_ENV == "production")
        assert cookies[name]["path"] == "/"

    profile = client.get("/api/v1/users/me")

    assert profile.status_code == 200
    assert profile.json()["email"] == response.json()["email"]


def test_register_returns_valid_uuid(client):
    response = client.post(REGISTER_URL, json=valid_payload())

    assert response.status_code == 201

    from uuid import UUID

    UUID(response.json()["id"])


def test_register_does_not_expose_password(client):
    response = client.post(REGISTER_URL, json=valid_payload())

    assert response.status_code == 201

    data = response.json()

    assert "password" not in data
    assert "hashed_password" not in data


def test_register_normalizes_email(client):
    payload = valid_payload()
    payload["email"] = "  SMITH@EXAMPLE.COM  "

    response = client.post(REGISTER_URL, json=payload)

    assert response.status_code == 201
    assert response.json()["email"] == "smith@example.com"


def test_register_stores_hashed_password(client, db_session):
    payload = valid_payload()

    response = client.post(REGISTER_URL, json=payload)

    assert response.status_code == 201

    user = db_session.scalar(select(User).where(User.email == payload["email"]))

    assert user is not None
    assert user.hashed_password != payload["password"]
    assert verify_password(payload["password"], user.hashed_password)


# -------------------------
# Negative tests
# -------------------------


def test_register_rejects_duplicate_email(client):
    payload = valid_payload()

    first_response = client.post(REGISTER_URL, json=payload)
    second_response = client.post(REGISTER_URL, json=payload)

    assert first_response.status_code == 201
    assert second_response.status_code == 409


@pytest.mark.parametrize(
    "email",
    [
        "invalid",
        "invalid@",
        "@example.com",
        "smith@example",
        "smith example@gmail.com",
        "smith@gmail..com",
    ],
)
def test_register_rejects_invalid_email(client, email):
    payload = valid_payload()
    payload["email"] = email

    response = client.post(REGISTER_URL, json=payload)

    assert response.status_code == 422


@pytest.mark.parametrize(
    "password",
    [
        "short",
        "alllowercase123!",
        "ALLUPPERCASE123!",
        "NoNumbersHere!",
        "NoSpecialChar123",
    ],
)
def test_register_rejects_weak_password(client, password):
    payload = valid_payload()
    payload["password"] = password

    response = client.post(REGISTER_URL, json=payload)

    assert response.status_code == 422


@pytest.mark.parametrize(
    "full_name",
    [
        "",
        "A",
        "   ",
        "S" * 101,
    ],
)
def test_register_rejects_invalid_name(client, full_name):
    payload = valid_payload()
    payload["full_name"] = full_name

    response = client.post(REGISTER_URL, json=payload)

    assert response.status_code == 422


def test_register_rejects_missing_fields(client):
    response = client.post(
        REGISTER_URL,
        json={"email": "smith@example.com"},
    )

    assert response.status_code == 422


def test_register_does_not_create_user_for_invalid_input(
    client,
    db_session,
):
    payload = valid_payload()
    payload["password"] = "weak"

    response = client.post(REGISTER_URL, json=payload)

    assert response.status_code == 422

    user = db_session.scalar(select(User).where(User.email == payload["email"]))

    assert user is None
