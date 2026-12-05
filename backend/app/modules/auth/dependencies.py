"""Cross-cutting auth dependencies.

`require_same_origin` protects cookie-authenticated mutations.
`get_current_user` decodes the access JWT from its HttpOnly cookie and resolves
the database user. Inactive-account enforcement lives in the resume dependency.
"""

from urllib.parse import urlsplit
from uuid import UUID

import jwt
from fastapi import Cookie, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.dependencies import get_db
from app.modules.auth.tokens import decode_access_token
from app.modules.users.models import User


def _normalized_origin(origin: str) -> tuple[str, str, int] | None:
    try:
        parsed = urlsplit(origin)
        hostname = parsed.hostname
        port = parsed.port
    except ValueError:
        return None

    if (
        parsed.scheme not in {"http", "https"}
        or hostname is None
        or parsed.username is not None
        or parsed.password is not None
        or parsed.path not in ("", "/")
        or parsed.query
        or parsed.fragment
    ):
        return None

    effective_port = port or (443 if parsed.scheme == "https" else 80)
    return parsed.scheme, hostname.lower(), effective_port


def require_same_origin(request: Request) -> None:
    """Reject browser requests carrying an Origin from a different origin."""

    origin = request.headers.get("origin")
    if origin is None:
        return

    request_origin = _normalized_origin(str(request.base_url))
    supplied_origin = _normalized_origin(origin)
    if request_origin is None or supplied_origin != request_origin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cross-origin request rejected",
        )


def get_current_user(
    access_token: str | None = Cookie(default=None),
    db: Session = Depends(get_db),
) -> User:
    """Authenticate the current user using the access-token cookie."""

    if access_token is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )

    try:
        payload = decode_access_token(access_token)
        user_id = UUID(payload["sub"])
    except (jwt.InvalidTokenError, ValueError, KeyError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token",
        ) from None

    user = db.scalar(select(User).where(User.id == user_id))

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )

    return user
