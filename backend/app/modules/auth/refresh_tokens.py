import hashlib
import secrets


def generate_refresh_token() -> str:
    """Generate a secure random refresh token."""
    return secrets.token_urlsafe(64)


def hash_refresh_token(token: str) -> str:
    """Hash the refresh token using SHA-256."""
    return hashlib.sha256(token.encode()).hexdigest()
