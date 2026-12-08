"""Profile, password, and appearance-preference business logic."""

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.modules.auth.models import RefreshToken
from app.modules.auth.security import hash_password, verify_password
from app.modules.users.models import ThemePreference, User, UserPreferences


class ProfileUpdateError(ValueError):
    """Raised when a profile update cannot be persisted."""


class InvalidCurrentPasswordError(ValueError):
    """Raised when the supplied current password is wrong."""


class SamePasswordError(ValueError):
    """Raised when the new password matches the current password."""


def _active_preferences(db: Session, user_id: UUID) -> UserPreferences:
    preferences = db.get(UserPreferences, user_id)

    if preferences is None:
        preferences = UserPreferences(user_id=user_id, theme=ThemePreference.system)
        db.add(preferences)
        try:
            db.commit()
        except SQLAlchemyError as exc:
            db.rollback()
            raise ProfileUpdateError("Could not load user preferences.") from exc
        db.refresh(preferences)

    return preferences


def get_preferences(db: Session, user_id: UUID) -> UserPreferences:
    """Return stored preferences, creating the safe default when absent."""

    return _active_preferences(db, user_id)


def update_preferences(
    db: Session,
    user_id: UUID,
    theme: ThemePreference,
) -> UserPreferences:
    """Persist one appearance preference for the user."""

    preferences = _active_preferences(db, user_id)
    preferences.theme = theme

    try:
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise ProfileUpdateError("Could not update preferences.") from exc

    db.refresh(preferences)
    return preferences


def update_profile(db: Session, user: User, full_name: str) -> User:
    """Persist the only editable profile field."""

    user.full_name = full_name

    try:
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise ProfileUpdateError("Could not update your profile.") from exc

    db.refresh(user)
    return user


def revoke_all_user_refresh_tokens(db: Session, user_id: UUID) -> int:
    """Revoke every active refresh token for a user after a password change."""

    now = datetime.now(UTC)
    result = db.execute(
        update(RefreshToken)
        .where(
            RefreshToken.user_id == user_id,
            RefreshToken.revoked_at.is_(None),
        )
        .values(revoked_at=now)
    )
    db.flush()
    return result.rowcount or 0


def change_password(
    db: Session,
    user: User,
    current_password: str,
    new_password: str,
) -> None:
    """Verify, rehash, revoke sessions, and persist a password change atomically."""

    if not verify_password(current_password, user.hashed_password):
        raise InvalidCurrentPasswordError("Current password is incorrect.")

    if current_password == new_password:
        raise SamePasswordError(
            "New password must be different from the current password."
        )

    user.hashed_password = hash_password(new_password)
    revoke_all_user_refresh_tokens(db, user.id)

    try:
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise ProfileUpdateError("Could not change your password.") from exc

    db.refresh(user)
