"""Opaque capability token helpers and outbound URL validation."""

from __future__ import annotations

import hashlib
import hmac
import re
import secrets
from urllib.parse import urlsplit

_CONTROL_OR_SPACE_RE = re.compile(r"[\x00-\x20\x7f]")


def generate_opaque_token(nbytes: int = 32) -> str:
    """Return a URL-safe cryptographically random token (256 bits by default)."""
    return secrets.token_urlsafe(nbytes)


def hash_opaque_token(token: str) -> str:
    """SHA-256 hex digest used for database lookup of opaque tokens."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def tokens_equal(a: str, b: str) -> bool:
    return hmac.compare_digest(a.encode("utf-8"), b.encode("utf-8"))


def validate_token_format(token: str, *, min_length: int = 20, max_length: int = 200) -> bool:
    return min_length <= len(token) <= max_length and all(ch.isalnum() or ch in "-_" for ch in token)


def normalize_http_url(
    value: str | None,
    *,
    require_https: bool = False,
    max_length: int = 2048,
) -> str | None:
    """Validate a reference URL (never fetched by the server).

    Rejects javascript:/data: schemes, userinfo tricks (https://a@b), control
    characters, and embedded whitespace. Returns None for None input.
    """
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("URL cannot be empty when provided.")
    if len(cleaned) > max_length:
        raise ValueError(f"URL must be at most {max_length} characters.")
    if _CONTROL_OR_SPACE_RE.search(cleaned):
        raise ValueError("URL must not contain whitespace or control characters.")
    parsed = urlsplit(cleaned)
    allowed_schemes = {"https"} if require_https else {"http", "https"}
    if parsed.scheme.lower() not in allowed_schemes:
        schemes = "https" if require_https else "http or https"
        raise ValueError(f"URL must use {schemes}.")
    if not parsed.hostname or "@" in parsed.netloc:
        raise ValueError("URL must have a valid hostname without embedded credentials.")
    return cleaned
