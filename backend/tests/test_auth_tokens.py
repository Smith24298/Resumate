from datetime import UTC, datetime, timedelta
from uuid import uuid4

import jwt
import pytest

from app.core.config import settings
from app.modules.auth.tokens import create_access_token, decode_access_token


def test_access_token_is_created():
    token = create_access_token(uuid4())

    assert isinstance(token, str)
    assert len(token) > 0


def test_access_token_contains_correct_claims():
    user_id = uuid4()

    token = create_access_token(user_id)
    payload = decode_access_token(token)

    assert payload["sub"] == str(user_id)
    assert payload["type"] == "access"
    assert payload["iss"] == settings.JWT_ISSUER
    assert payload["aud"] == settings.JWT_AUDIENCE
    assert "jti" in payload
    assert "iat" in payload
    assert "exp" in payload


def test_access_token_has_unique_jti():
    user_id = uuid4()

    token_a = decode_access_token(create_access_token(user_id))
    token_b = decode_access_token(create_access_token(user_id))

    assert token_a["jti"] != token_b["jti"]


def test_access_token_expiration_is_configured():
    payload = decode_access_token(create_access_token(uuid4()))

    expected_duration = settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60

    assert payload["exp"] - payload["iat"] == expected_duration


def test_expired_token_is_rejected():
    now = datetime.now(UTC)

    payload = {
        "sub": str(uuid4()),
        "iat": now - timedelta(minutes=20),
        "exp": now - timedelta(minutes=5),
        "jti": str(uuid4()),
        "iss": settings.JWT_ISSUER,
        "aud": settings.JWT_AUDIENCE,
        "type": "access",
    }

    token = jwt.encode(
        payload,
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )

    with pytest.raises(jwt.ExpiredSignatureError):
        decode_access_token(token)


def test_token_expired_at_boundary_is_rejected():
    now = datetime.now(UTC)
    token = jwt.encode(
        {
            "sub": str(uuid4()),
            "iat": now - timedelta(minutes=15),
            "exp": now - timedelta(seconds=1),
            "jti": str(uuid4()),
            "iss": settings.JWT_ISSUER,
            "aud": settings.JWT_AUDIENCE,
            "type": "access",
        },
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )

    with pytest.raises(jwt.ExpiredSignatureError):
        decode_access_token(token)


@pytest.mark.parametrize("claim", ["exp", "sub", "iat", "jti", "iss", "aud", "type"])
def test_token_missing_required_claim_is_rejected(claim):
    now = datetime.now(UTC)
    payload = {
        "sub": str(uuid4()),
        "iat": now,
        "exp": now + timedelta(minutes=15),
        "jti": str(uuid4()),
        "iss": settings.JWT_ISSUER,
        "aud": settings.JWT_AUDIENCE,
        "type": "access",
    }
    del payload[claim]

    token = jwt.encode(
        payload,
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )

    with pytest.raises(jwt.InvalidTokenError):
        decode_access_token(token)


def test_token_signed_with_wrong_secret_is_rejected():
    token = jwt.encode(
        {
            "sub": str(uuid4()),
            "iat": datetime.now(UTC),
            "exp": datetime.now(UTC) + timedelta(minutes=15),
            "jti": str(uuid4()),
            "iss": settings.JWT_ISSUER,
            "aud": settings.JWT_AUDIENCE,
            "type": "access",
        },
        "different-secret-key-that-is-at-least-32-bytes",
        algorithm=settings.JWT_ALGORITHM,
    )

    with pytest.raises(jwt.InvalidTokenError):
        decode_access_token(token)


@pytest.mark.parametrize(
    ("claim", "value"),
    [
        ("iss", "https://wrong-issuer.example"),
        ("aud", "wrong-api"),
    ],
)
def test_token_with_wrong_issuer_or_audience_is_rejected(claim, value):
    now = datetime.now(UTC)
    payload = {
        "sub": str(uuid4()),
        "iat": now,
        "exp": now + timedelta(minutes=15),
        "jti": str(uuid4()),
        "iss": settings.JWT_ISSUER,
        "aud": settings.JWT_AUDIENCE,
        "type": "access",
    }
    payload[claim] = value
    token = jwt.encode(
        payload,
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )

    with pytest.raises(jwt.InvalidTokenError):
        decode_access_token(token)


def test_tampered_token_is_rejected():
    token = create_access_token(uuid4())
    header, payload, signature = token.split(".")

    replacement = "A" if signature[0] != "A" else "B"
    tampered_token = f"{header}.{payload}.{replacement}{signature[1:]}"

    with pytest.raises(jwt.InvalidTokenError):
        decode_access_token(tampered_token)


def test_malformed_token_is_rejected():
    with pytest.raises(jwt.InvalidTokenError):
        decode_access_token("not-a-jwt")


def test_wrong_token_type_is_rejected():
    now = datetime.now(UTC)

    payload = {
        "sub": str(uuid4()),
        "iat": now,
        "exp": now + timedelta(minutes=15),
        "jti": str(uuid4()),
        "iss": settings.JWT_ISSUER,
        "aud": settings.JWT_AUDIENCE,
        "type": "refresh",
    }

    token = jwt.encode(
        payload,
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )

    with pytest.raises(jwt.InvalidTokenError, match="Invalid token type"):
        decode_access_token(token)
