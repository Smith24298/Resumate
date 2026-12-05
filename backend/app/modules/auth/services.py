"""Authentication business logic.

Passwords are hashed with Argon2 through `security.py`; access JWTs are minted
in `tokens.py`; refresh tokens are random strings stored only as SHA-256 hashes.
Rotation revokes the old row and detects reuse by revoking the whole family.
"""

from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid7

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.modules.auth.models import RefreshToken
from app.modules.auth.refresh_tokens import (
    generate_refresh_token,
    hash_refresh_token,
)
from app.modules.auth.schemas import (
    LoginRequest,
    LoginResult,
    RegisterRequest,
    RegisterResponse,
    UserResponse,
)
from app.modules.auth.security import hash_password, verify_password
from app.modules.auth.tokens import create_access_token
from app.modules.users.models import User


class RefreshTokenReuseError(Exception):
    """Raised when a previously revoked refresh token is reused."""


def _as_utc(value: datetime) -> datetime:
    """Normalize database timestamps that may be naive under SQLite."""
    return value if value.tzinfo is not None else value.replace(tzinfo=UTC)


def register_user(db: Session, user_data: RegisterRequest) -> RegisterResponse:
    """
    Registers a new user in the database.

    Args:
        db (Session): The SQLAlchemy database session.
        user_data (RegisterRequest): The user registration data.

    Returns:
        User: The newly created user object.

    Raises:
        ValueError: If the email is already registered.
    """
    existing_user = db.scalar(select(User).where(User.email == user_data.email))
    if existing_user:
        raise ValueError("Email is already registered.")

    user = User(
        email=user_data.email,
        full_name=user_data.full_name,
        hashed_password=hash_password(user_data.password),
    )
    db.add(user)
    try:
        db.flush()
        access_token = create_access_token(user.id)
        refresh_token = store_refresh_token(db, user_id=user.id)
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise ValueError("Email is already registered.")
    return RegisterResponse(
        user=UserResponse.model_validate(user),
        access_token=access_token,
        refresh_token=refresh_token,
    )


def store_refresh_token(
    db: Session,
    user_id: UUID,
    family_id: UUID | None = None,
) -> str:
    """Generate and persist a refresh token. Return the raw token once."""

    raw_token = generate_refresh_token()

    token_record = RefreshToken(
        user_id=user_id,
        family_id=family_id or uuid7(),
        token_hash=hash_refresh_token(raw_token),
        expires_at=datetime.now(UTC)
        + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )

    db.add(token_record)
    db.flush()

    return raw_token


def revoke_refresh_token(
    db: Session,
    token_hash: str,
) -> bool:
    """Revoke an active refresh token."""

    token_record = db.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == token_hash,
            RefreshToken.revoked_at.is_(None),
        )
    )

    if token_record is None:
        return False

    token_record.revoked_at = datetime.now(UTC)
    db.flush()

    return True


def revoke_token_family(
    db: Session,
    family_id: UUID,
) -> int:
    """Revoke every active refresh token in a family."""

    now = datetime.now(UTC)

    result = db.execute(
        update(RefreshToken)
        .where(
            RefreshToken.family_id == family_id,
            RefreshToken.revoked_at.is_(None),
        )
        .values(revoked_at=now)
    )

    db.flush()

    return result.rowcount or 0


def rotate_refresh_token(
    db: Session,
    raw_token: str,
) -> tuple[str, UUID]:
    """Rotate a refresh token and detect reuse."""

    token_hash = hash_refresh_token(raw_token)

    token_record = db.scalar(
        select(RefreshToken)
        .where(RefreshToken.token_hash == token_hash)
        .with_for_update()
    )

    if token_record is None:
        raise ValueError("Invalid refresh token")

    if token_record.revoked_at is not None:
        revoke_token_family(db, token_record.family_id)
        db.commit()
        raise RefreshTokenReuseError("Refresh token reuse detected")

    if _as_utc(token_record.expires_at) <= datetime.now(UTC):
        raise ValueError("Refresh token expired")

    token_record.revoked_at = datetime.now(UTC)

    new_token = store_refresh_token(
        db=db,
        user_id=token_record.user_id,
        family_id=token_record.family_id,
    )

    new_record = db.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == hash_refresh_token(new_token)
        )
    )

    token_record.replaced_by_token_id = new_record.id

    db.commit()

    return new_token, token_record.user_id


def login_user(db: Session, payload: LoginRequest) -> LoginResult:
    """Authenticate a user and return access and refresh tokens."""
    user = db.scalar(select(User).where(User.email == payload.email))

    if user is None or not verify_password(payload.password, user.hashed_password):
        raise ValueError("Invalid email or password")

    access_token = create_access_token(user.id)

    refresh_token = store_refresh_token(db=db, user_id=user.id)

    db.commit()

    return LoginResult(
        user=UserResponse.model_validate(user),
        access_token=access_token,
        refresh_token=refresh_token,
    )


def logout_user(db: Session, raw_token: str | None) -> bool:
    """Revoke the refresh-token family associated with a token."""

    if raw_token is None:
        return False

    token_hash = hash_refresh_token(raw_token)

    token_record = db.scalar(
        select(RefreshToken).where(RefreshToken.token_hash == token_hash)
    )

    if token_record is None:
        return False

    revoke_token_family(db, token_record.family_id)
    db.commit()

    return True
