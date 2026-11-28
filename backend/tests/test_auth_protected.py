from datetime import UTC, datetime, timedelta
from uuid import uuid4

import jwt
import pytest
from sqlalchemy import select

from app.core.config import settings
from app.modules.auth.models import RefreshToken
from app.modules.auth.refresh_tokens import hash_refresh_token
from app.modules.users.models import User


def register_and_login(client):
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Protected User",
            "email": "protected@example.com",
            "password": "StrongPassword123!",
        },
    )

    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "protected@example.com",
            "password": "StrongPassword123!",
        },
    )

    assert response.status_code == 200
    return response


def test_authenticated_user_can_access_profile(client):
    register_and_login(client)

    response = client.get("/api/v1/users/me")

    assert response.status_code == 200
    assert response.json()["email"] == "protected@example.com"
    assert response.json()["full_name"] == "Protected User"
    assert "hashed_password" not in response.json()


def test_profile_rejects_missing_access_token(client):
    response = client.get("/api/v1/users/me")

    assert response.status_code == 401
    assert response.json()["detail"] == "Authentication required"


def test_profile_rejects_invalid_access_token(client):
    client.cookies.set("access_token", "invalid-token")

    response = client.get("/api/v1/users/me")

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid or expired access token"


@pytest.mark.parametrize("token_kind", ["tampered", "wrong_type"])
def test_profile_rejects_tampered_and_wrong_type_access_tokens(client, token_kind):
    now = datetime.now(UTC)
    payload = {
        "sub": str(uuid4()),
        "iat": now,
        "exp": now + timedelta(minutes=15),
        "jti": str(uuid4()),
        "iss": settings.JWT_ISSUER,
        "aud": settings.JWT_AUDIENCE,
        "type": "refresh" if token_kind == "wrong_type" else "access",
    }
    token = jwt.encode(
        payload,
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )
    if token_kind == "tampered":
        header, body, signature = token.split(".")
        replacement = "A" if signature[0] != "A" else "B"
        token = f"{header}.{body}.{replacement}{signature[1:]}"

    response = client.get(
        "/api/v1/users/me",
        headers={"Cookie": f"access_token={token}"},
    )

    assert response.status_code == 401


def test_profile_rejects_expired_access_token(client):
    now = datetime.now(UTC)

    expired_token = jwt.encode(
        {
            "sub": str(uuid4()),
            "iat": now - timedelta(minutes=20),
            "exp": now - timedelta(minutes=10),
            "jti": str(uuid4()),
            "iss": settings.JWT_ISSUER,
            "aud": settings.JWT_AUDIENCE,
            "type": "access",
        },
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )

    client.cookies.set("access_token", expired_token)

    response = client.get("/api/v1/users/me")

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid or expired access token"


def test_profile_rejects_deleted_user(client, db_session):
    login_response = register_and_login(client)
    refresh_token = login_response.cookies["refresh_token"]

    user = db_session.scalar(select(User).where(User.email == "protected@example.com"))

    assert user is not None

    db_session.delete(user)
    db_session.commit()

    response = client.get("/api/v1/users/me")

    assert response.status_code == 401
    assert response.json()["detail"] == "User not found"
    assert (
        db_session.scalar(
            select(RefreshToken).where(
                RefreshToken.token_hash == hash_refresh_token(refresh_token)
            )
        )
        is None
    )
