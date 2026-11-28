from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from threading import Barrier
from uuid import uuid4

import pytest
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.modules.auth.models import RefreshToken
from app.modules.auth.refresh_tokens import hash_refresh_token
from app.modules.auth.services import (
    RefreshTokenReuseError,
    revoke_refresh_token,
    revoke_token_family,
    rotate_refresh_token,
    store_refresh_token,
)
from app.modules.users.models import User


def create_test_user(db_session):
    user = User(
        email=f"{uuid4().hex}@example.com",
        full_name="Test User",
        hashed_password="test-hash",
    )
    db_session.add(user)
    db_session.flush()
    return user


def test_refresh_token_is_persisted(db_session):
    user = create_test_user(db_session)

    raw_token = store_refresh_token(db_session, user.id)

    record = db_session.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(raw_token)
        )
    )

    assert record is not None
    assert record.user_id == user.id


def test_only_hashed_token_is_stored(db_session):
    user = create_test_user(db_session)

    raw_token = store_refresh_token(db_session, user.id)

    record = db_session.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(raw_token)
        )
    )

    assert record.token_hash == hash_refresh_token(raw_token)
    assert record.token_hash != raw_token
    assert len(record.token_hash) == 64


def test_refresh_token_has_seven_day_expiry(db_session):
    user = create_test_user(db_session)

    before_creation = datetime.now(UTC)
    store_refresh_token(db_session, user.id)
    after_creation = datetime.now(UTC)

    record = db_session.scalar(
        select(RefreshToken).where(RefreshToken.user_id == user.id)
    )

    expected_duration = timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

    assert before_creation + expected_duration <= record.expires_at
    assert record.expires_at <= after_creation + expected_duration


def test_refresh_tokens_can_share_family(db_session):
    user = create_test_user(db_session)
    family_id = uuid4()

    token_a = store_refresh_token(db_session, user.id, family_id)
    token_b = store_refresh_token(db_session, user.id, family_id)

    records = db_session.scalars(
        select(RefreshToken).where(
            RefreshToken.token_hash.in_(
                [hash_refresh_token(token_a), hash_refresh_token(token_b)]
            )
        )
    ).all()

    assert len(records) == 2
    assert all(record.family_id == family_id for record in records)


def test_new_refresh_tokens_get_different_families(db_session):
    user = create_test_user(db_session)

    token_a = store_refresh_token(db_session, user.id)
    token_b = store_refresh_token(db_session, user.id)

    records = db_session.scalars(
        select(RefreshToken).where(
            RefreshToken.token_hash.in_(
                [hash_refresh_token(token_a), hash_refresh_token(token_b)]
            )
        )
    ).all()

    assert len(records) == 2
    assert records[0].family_id != records[1].family_id


def test_active_refresh_token_can_be_revoked(db_session):
    user = create_test_user(db_session)
    raw_token = store_refresh_token(db_session, user.id)

    result = revoke_refresh_token(
        db_session,
        hash_refresh_token(raw_token),
    )

    record = db_session.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(raw_token)
        )
    )

    assert result is True
    assert record.revoked_at is not None


def test_unknown_refresh_token_cannot_be_revoked(db_session):
    result = revoke_refresh_token(db_session, "a" * 64)

    assert result is False


def test_already_revoked_token_cannot_be_revoked_again(db_session):
    user = create_test_user(db_session)
    raw_token = store_refresh_token(db_session, user.id)
    token_hash = hash_refresh_token(raw_token)

    first_result = revoke_refresh_token(db_session, token_hash)
    second_result = revoke_refresh_token(db_session, token_hash)

    assert first_result is True
    assert second_result is False


def test_token_family_revokes_all_active_tokens(db_session):
    user = create_test_user(db_session)
    family_id = uuid4()

    store_refresh_token(db_session, user.id, family_id)
    store_refresh_token(db_session, user.id, family_id)
    store_refresh_token(db_session, user.id, family_id)

    revoked_count = revoke_token_family(db_session, family_id)

    records = db_session.scalars(
        select(RefreshToken).where(RefreshToken.family_id == family_id)
    ).all()

    assert revoked_count == 3
    assert all(record.revoked_at is not None for record in records)


def test_token_family_does_not_revoke_other_families(db_session):
    user = create_test_user(db_session)

    family_a = uuid4()
    family_b = uuid4()

    token_a = store_refresh_token(db_session, user.id, family_a)
    token_b = store_refresh_token(db_session, user.id, family_b)

    revoke_token_family(db_session, family_a)

    record_a = db_session.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(token_a)
        )
    )
    record_b = db_session.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(token_b)
        )
    )

    assert record_a.revoked_at is not None
    assert record_b.revoked_at is None


def test_revoking_family_twice_returns_zero(db_session):
    user = create_test_user(db_session)
    family_id = uuid4()

    store_refresh_token(db_session, user.id, family_id)

    first_count = revoke_token_family(db_session, family_id)
    second_count = revoke_token_family(db_session, family_id)

    assert first_count == 1
    assert second_count == 0


def test_refresh_token_rotates_successfully(db_session):
    user = create_test_user(db_session)
    original_token = store_refresh_token(db_session, user.id)

    original_hash = hash_refresh_token(original_token)

    new_token, _ = rotate_refresh_token(db_session, original_token)

    old_record = db_session.scalar(
        select(RefreshToken).where(RefreshToken.token_hash == original_hash)
    )

    new_record = db_session.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(new_token)
        )
    )

    assert old_record.revoked_at is not None
    assert new_record is not None
    assert new_record.revoked_at is None
    assert new_record.user_id == user.id
    assert new_record.family_id == old_record.family_id
    assert new_record.id == old_record.replaced_by_token_id


def test_unknown_refresh_token_is_rejected(db_session):
    with pytest.raises(ValueError, match="Invalid refresh token"):
        rotate_refresh_token(db_session, "unknown-token")


def test_expired_refresh_token_is_rejected(db_session):
    user = create_test_user(db_session)
    raw_token = store_refresh_token(db_session, user.id)

    record = db_session.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(raw_token)
        )
    )

    record.expires_at = datetime.now(UTC) - timedelta(minutes=1)
    db_session.flush()

    with pytest.raises(ValueError, match="Refresh token expired"):
        rotate_refresh_token(db_session, raw_token)

    assert record.revoked_at is None


def test_refresh_token_expired_at_current_time_is_rejected(db_session):
    user = create_test_user(db_session)
    raw_token = store_refresh_token(db_session, user.id)
    record = db_session.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(raw_token)
        )
    )
    record.expires_at = datetime.now(UTC)
    db_session.flush()

    with pytest.raises(ValueError, match="Refresh token expired"):
        rotate_refresh_token(db_session, raw_token)


def test_reused_refresh_token_revokes_entire_family(db_session):
    user = create_test_user(db_session)
    original_token = store_refresh_token(db_session, user.id)

    rotated_token, _ = rotate_refresh_token(db_session, original_token)

    with pytest.raises(RefreshTokenReuseError):
        rotate_refresh_token(db_session, original_token)

    records = db_session.scalars(
        select(RefreshToken).where(RefreshToken.user_id == user.id)
    ).all()

    assert len(records) == 2
    assert all(record.revoked_at is not None for record in records)


def test_concurrent_refresh_requests_use_separate_database_sessions(test_engine):
    user_id = uuid4()
    raw_token = None
    try:
        with Session(test_engine) as seed_session:
            user = User(
                id=user_id,
                email=f"{user_id.hex}@example.com",
                full_name="Concurrent User",
                hashed_password="test-hash",
            )
            seed_session.add(user)
            seed_session.commit()
            raw_token = store_refresh_token(seed_session, user_id)
            seed_session.commit()

        barrier = Barrier(2)

        def refresh():
            with Session(test_engine) as session:
                barrier.wait(timeout=10)
                try:
                    replacement, _ = rotate_refresh_token(session, raw_token)
                    return "rotated", replacement
                except RefreshTokenReuseError:
                    return "reuse", None

        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(lambda _: refresh(), range(2)))

        assert sorted(result for result, _ in results) == ["reuse", "rotated"]

        with Session(test_engine) as verification_session:
            records = verification_session.scalars(
                select(RefreshToken).where(RefreshToken.user_id == user_id)
            ).all()
            assert len(records) == 2
            assert all(record.revoked_at is not None for record in records)
    finally:
        with Session(test_engine) as cleanup_session:
            cleanup_session.execute(delete(User).where(User.id == user_id))
            cleanup_session.commit()
