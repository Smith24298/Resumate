from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import select

from app.modules.auth.models import RefreshToken
from app.modules.auth.refresh_tokens import hash_refresh_token
from app.modules.auth.tokens import decode_access_token
from app.modules.users.models import User

PASSWORD = "StrongPassword123!"


def register_user(client, name="Journey User"):
    email = f"journey-{uuid4().hex}@example.com"
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": name,
            "email": email,
            "password": PASSWORD,
        },
    )
    assert response.status_code == 201
    return response.json()


def login_user(client, email):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": PASSWORD},
    )
    assert response.status_code == 200
    return response


def token_record(db_session, raw_token):
    return db_session.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(raw_token)
        )
    )


def request_with_cookies(client, method, path, cookies, **kwargs):
    client.cookies.clear()
    cookie_header = "; ".join(f"{name}={value}" for name, value in cookies.items())
    headers = {**kwargs.pop("headers", {}), "Cookie": cookie_header}
    return client.request(method, path, headers=headers, **kwargs)


def test_new_user_registration_login_profile_and_logout_journey(client, db_session):
    user_data = register_user(client)
    persisted_user = db_session.get(User, user_data["id"])
    assert persisted_user is not None
    assert persisted_user.email == user_data["email"]

    login_response = login_user(client, user_data["email"])
    access_token = login_response.cookies["access_token"]
    refresh_token = login_response.cookies["refresh_token"]

    profile = request_with_cookies(
        client,
        "GET",
        "/api/v1/users/me",
        {"access_token": access_token},
    )
    assert profile.status_code == 200
    assert profile.json()["id"] == user_data["id"]

    original_access_exp = decode_access_token(access_token)["exp"]
    refresh_record = token_record(db_session, refresh_token)
    assert refresh_record is not None
    family_id = refresh_record.family_id

    logout_response = request_with_cookies(
        client,
        "POST",
        "/api/v1/auth/logout",
        {"refresh_token": refresh_token},
    )
    assert logout_response.status_code == 200
    assert token_record(db_session, refresh_token).revoked_at is not None
    assert all(
        "Max-Age=0" in header
        for header in logout_response.headers.get_list("set-cookie")
    )

    rejected_refresh = request_with_cookies(
        client,
        "POST",
        "/api/v1/auth/refresh-token",
        {"refresh_token": refresh_token},
    )
    assert rejected_refresh.status_code == 401

    # Logout revokes refresh credentials but does not revoke the access JWT.
    profile_after_logout = request_with_cookies(
        client,
        "GET",
        "/api/v1/users/me",
        {"access_token": access_token},
    )
    assert profile_after_logout.status_code == 200
    assert decode_access_token(access_token)["exp"] == original_access_exp
    assert original_access_exp > datetime.now(UTC).timestamp()
    assert (
        db_session.scalar(
            select(RefreshToken).where(RefreshToken.family_id == family_id)
        ).revoked_at
        is not None
    )


def test_refresh_rotation_and_reuse_revokes_only_its_family(client, db_session):
    user_data = register_user(client)
    first_login = login_user(client, user_data["email"])
    original_refresh = first_login.cookies["refresh_token"]
    first_token_record = token_record(db_session, original_refresh)
    assert first_token_record is not None
    first_family_id = first_token_record.family_id

    second_login = login_user(client, user_data["email"])
    unrelated_refresh = second_login.cookies["refresh_token"]
    unrelated_record = token_record(db_session, unrelated_refresh)
    assert unrelated_record is not None
    assert unrelated_record.family_id != first_family_id

    rotated = request_with_cookies(
        client,
        "POST",
        "/api/v1/auth/refresh-token",
        {"refresh_token": original_refresh},
    )
    assert rotated.status_code == 200
    replacement_refresh = rotated.cookies["refresh_token"]
    replacement_record = token_record(db_session, replacement_refresh)
    assert replacement_record is not None
    assert replacement_record.family_id == first_family_id
    assert first_token_record.revoked_at is not None
    assert first_token_record.replaced_by_token_id == replacement_record.id

    profile = request_with_cookies(
        client,
        "GET",
        "/api/v1/users/me",
        {"access_token": rotated.cookies["access_token"]},
    )
    assert profile.status_code == 200
    assert profile.json()["id"] == user_data["id"]

    replay = request_with_cookies(
        client,
        "POST",
        "/api/v1/auth/refresh-token",
        {"refresh_token": original_refresh},
    )
    assert replay.status_code == 401

    affected_tokens = db_session.scalars(
        select(RefreshToken).where(RefreshToken.family_id == first_family_id)
    ).all()
    assert len(affected_tokens) == 2
    assert all(token.revoked_at is not None for token in affected_tokens)
    assert unrelated_record.revoked_at is None

    replacement_replay = request_with_cookies(
        client,
        "POST",
        "/api/v1/auth/refresh-token",
        {"refresh_token": replacement_refresh},
    )
    assert replacement_replay.status_code == 401


def test_multiple_device_logout_preserves_other_device(client, db_session):
    user_data = register_user(client)
    device_a = login_user(client, user_data["email"])
    device_b = login_user(client, user_data["email"])

    access_a = device_a.cookies["access_token"]
    refresh_a = device_a.cookies["refresh_token"]
    access_b = device_b.cookies["access_token"]
    refresh_b = device_b.cookies["refresh_token"]

    record_a = token_record(db_session, refresh_a)
    record_b = token_record(db_session, refresh_b)
    assert record_a is not None and record_b is not None
    assert record_a.family_id != record_b.family_id

    logout = request_with_cookies(
        client,
        "POST",
        "/api/v1/auth/logout",
        {"refresh_token": refresh_a},
    )
    assert logout.status_code == 200
    assert record_a.revoked_at is not None
    assert record_b.revoked_at is None

    device_a_profile = request_with_cookies(
        client,
        "GET",
        "/api/v1/users/me",
        {"access_token": access_a},
    )
    device_b_profile = request_with_cookies(
        client,
        "GET",
        "/api/v1/users/me",
        {"access_token": access_b},
    )
    assert device_a_profile.status_code == 200
    assert device_b_profile.status_code == 200

    device_a_refresh = request_with_cookies(
        client,
        "POST",
        "/api/v1/auth/refresh-token",
        {"refresh_token": refresh_a},
    )
    device_b_refresh = request_with_cookies(
        client,
        "POST",
        "/api/v1/auth/refresh-token",
        {"refresh_token": refresh_b},
    )
    assert device_a_refresh.status_code == 401
    assert device_b_refresh.status_code == 200


def test_multiple_users_receive_only_their_own_profiles(client, db_session):
    user_a = register_user(client, name="User A")
    user_b = register_user(client, name="User B")

    login_a = login_user(client, user_a["email"])
    login_b = login_user(client, user_b["email"])
    refresh_a = login_a.cookies["refresh_token"]
    refresh_b = login_b.cookies["refresh_token"]
    record_a = token_record(db_session, refresh_a)
    record_b = token_record(db_session, refresh_b)
    assert record_a is not None and record_b is not None

    profile_a = request_with_cookies(
        client,
        "GET",
        "/api/v1/users/me",
        {"access_token": login_a.cookies["access_token"]},
    )
    profile_b = request_with_cookies(
        client,
        "GET",
        "/api/v1/users/me",
        {"access_token": login_b.cookies["access_token"]},
    )
    assert profile_a.status_code == profile_b.status_code == 200
    assert profile_a.json()["id"] == user_a["id"]
    assert profile_b.json()["id"] == user_b["id"]

    request_with_cookies(
        client,
        "POST",
        "/api/v1/auth/logout",
        {"refresh_token": refresh_a},
    )
    assert record_a.revoked_at is not None
    assert record_b.revoked_at is None

    refreshed_b = request_with_cookies(
        client,
        "POST",
        "/api/v1/auth/refresh-token",
        {"refresh_token": refresh_b},
    )
    assert refreshed_b.status_code == 200
