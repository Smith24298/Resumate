
from app.modules.auth.refresh_tokens import (
    generate_refresh_token,
    hash_refresh_token,
)


def test_refresh_token_is_generated():
    token = generate_refresh_token()

    assert isinstance(token, str)
    assert len(token) > 0


def test_refresh_tokens_are_unique():
    token_a = generate_refresh_token()
    token_b = generate_refresh_token()

    assert token_a != token_b


def test_refresh_token_hash_is_deterministic():
    token = generate_refresh_token()

    assert hash_refresh_token(token) == hash_refresh_token(token)


def test_refresh_token_hash_is_sha256():
    token = generate_refresh_token()
    hashed = hash_refresh_token(token)

    assert len(hashed) == 64


def test_different_tokens_have_different_hashes():
    token_a = generate_refresh_token()
    token_b = generate_refresh_token()

    assert hash_refresh_token(token_a) != hash_refresh_token(token_b)


def test_hash_does_not_equal_raw_token():
    token = generate_refresh_token()

    assert hash_refresh_token(token) != token
