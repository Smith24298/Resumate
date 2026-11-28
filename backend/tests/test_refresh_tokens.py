import hashlib
import re

from app.modules.auth.refresh_tokens import (
    generate_refresh_token,
    hash_refresh_token,
)


def test_refresh_token_is_generated():
    token = generate_refresh_token()

    assert isinstance(token, str)
    assert len(token) == 86
    assert re.fullmatch(r"[A-Za-z0-9_-]+", token)


def test_refresh_tokens_are_unique():
    tokens = {generate_refresh_token() for _ in range(50)}

    assert len(tokens) == 50


def test_refresh_token_hash_is_deterministic():
    token = generate_refresh_token()

    assert hash_refresh_token(token) == hash_refresh_token(token)


def test_refresh_token_hash_is_sha256():
    token = "known-refresh-token"

    assert hash_refresh_token(token) == hashlib.sha256(token.encode()).hexdigest()


def test_different_tokens_have_different_hashes():
    token_a = generate_refresh_token()
    token_b = generate_refresh_token()

    assert hash_refresh_token(token_a) != hash_refresh_token(token_b)


def test_hash_does_not_equal_raw_token():
    token = generate_refresh_token()

    assert hash_refresh_token(token) != token
