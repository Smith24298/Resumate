import pytest
from sqlalchemy import select

from app.modules.auth.models import RefreshToken
from app.modules.auth.refresh_tokens import hash_refresh_token


def register_and_login(client):
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Test User",
            "email": "refresh@example.com",
            "password": "StrongPassword123!",
        },
    )

    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "refresh@example.com",
            "password": "StrongPassword123!",
        },
    )

    assert response.status_code == 200
    return response


def refresh_with_token(client, token):
    client.cookies.clear()
    client.cookies.set("refresh_token", token)
    return client.post("/api/v1/auth/refresh-token")


def test_refresh_token_success(client, db_session):
    login_response = register_and_login(client)

    old_refresh_token = login_response.cookies["refresh_token"]
    old_access_token = login_response.cookies["access_token"]

    response = client.post("/api/v1/auth/refresh-token")

    assert response.status_code == 200

    data = response.json()
    assert data["email"] == "refresh@example.com"
    assert "access_token" not in data
    assert "refresh_token" not in data

    new_refresh_token = response.cookies["refresh_token"]
    new_access_token = response.cookies["access_token"]

    assert new_refresh_token != old_refresh_token
    assert new_access_token != old_access_token

    old_record = db_session.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(old_refresh_token)
        )
    )

    new_record = db_session.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(new_refresh_token)
        )
    )

    assert old_record is not None
    assert new_record is not None
    assert old_record.revoked_at is not None
    assert old_record.replaced_by_token_id == new_record.id
    assert old_record.family_id == new_record.family_id
    assert new_record.revoked_at is None


def test_refresh_rejects_missing_cookie(client):
    response = client.post("/api/v1/auth/refresh-token")

    assert response.status_code == 401


@pytest.mark.parametrize(
    "invalid_token",
    ["invalid-token", "%", "null", "A" * 10000],
)
def test_refresh_rejects_invalid_cookie(client, invalid_token):
    client.cookies.set("refresh_token", invalid_token)

    response = client.post("/api/v1/auth/refresh-token")

    assert response.status_code == 401


def test_refresh_rejects_expired_token(client, db_session):
    from datetime import UTC, datetime, timedelta

    login_response = register_and_login(client)
    raw_token = login_response.cookies["refresh_token"]

    token_record = db_session.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(raw_token)
        )
    )

    assert token_record is not None
    token_record.expires_at = datetime.now(UTC) - timedelta(seconds=1)
    db_session.flush()

    response = client.post("/api/v1/auth/refresh-token")

    assert response.status_code == 401
    assert response.json()["detail"] == "Refresh token expired"


def test_reused_refresh_token_revokes_entire_family(client, db_session):
    login_response = register_and_login(client)

    original_token = login_response.cookies["refresh_token"]

    # First refresh: original token is rotated.
    first_refresh = client.post("/api/v1/auth/refresh-token")
    assert first_refresh.status_code == 200

    # Replay the original token.
    replay_response = refresh_with_token(client, original_token)

    assert replay_response.status_code == 401
    assert replay_response.json()["detail"] == "Refresh token reuse detected"

    # Every token in the original family must now be revoked.
    family_records = db_session.scalars(
        select(RefreshToken).where(
            RefreshToken.family_id
            == db_session.scalar(
                select(RefreshToken.family_id).where(
                    RefreshToken.token_hash == hash_refresh_token(original_token)
                )
            )
        )
    ).all()

    assert len(family_records) >= 2
    assert all(record.revoked_at is not None for record in family_records)


def test_reused_refresh_token_cannot_be_used_again(client):
    login_response = register_and_login(client)

    original_token = login_response.cookies["refresh_token"]

    first_refresh = client.post("/api/v1/auth/refresh-token")
    assert first_refresh.status_code == 200

    # Reuse original token.
    first_replay = refresh_with_token(client, original_token)
    assert first_replay.status_code == 401

    # Try using the replacement token after family revocation.
    second_replay = refresh_with_token(
        client,
        first_refresh.cookies["refresh_token"],
    )

    assert second_replay.status_code == 401
    assert second_replay.json()["detail"] == "Refresh token reuse detected"
