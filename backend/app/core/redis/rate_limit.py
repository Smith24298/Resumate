"""Redis-backed sliding-window rate limiter with safe in-memory fallback.

Application traffic is never blocked because Redis is unreachable: when Redis
cannot be reached within a short timeout, a thread-safe in-process sliding window
enforces the same limit and Redis is retried after a cooldown.
"""

from __future__ import annotations

import hashlib
import threading
import time
import uuid
from collections.abc import Callable

from fastapi import HTTPException, Request, status

from app.core.config import settings

_redis_client = None
_redis_unavailable_until = 0.0
_lock = threading.Lock()
_memory_windows: dict[str, list[float]] = {}


def _get_redis():
    global _redis_client
    if _redis_client is None:
        import redis

        _redis_client = redis.Redis.from_url(
            settings.REDIS_URL,
            socket_connect_timeout=0.2,
            socket_timeout=0.2,
            decode_responses=True,
        )
    return _redis_client


def reset_rate_limits() -> None:
    """Reset in-memory windows and cooldown state (used by tests)."""
    global _redis_unavailable_until
    with _lock:
        _memory_windows.clear()
        _redis_unavailable_until = 0.0


def _identity_hash(identity: str) -> str:
    return hashlib.sha256(identity.encode("utf-8")).hexdigest()[:24]


def _client_host(request: Request) -> str:
    return request.client.host if request.client and request.client.host else "unknown"


def default_identity(request: Request, key_by: str) -> str:
    if key_by == "ip":
        return _client_host(request)
    if key_by == "path_ip":
        return f"{request.url.path}:{_client_host(request)}"
    # Default: authenticated user id from access cookie when present, else IP.
    from app.modules.auth.tokens import decode_access_token

    token = request.cookies.get("access_token")
    if token:
        try:
            payload = decode_access_token(token)
            sub = payload.get("sub")
            if isinstance(sub, str) and sub:
                return f"user:{sub}"
        except Exception:
            pass
    return f"ip:{_client_host(request)}"


def _check_redis(key: str, limit: int, window_seconds: int) -> tuple[bool, int, int] | None:
    global _redis_unavailable_until
    if time.monotonic() < _redis_unavailable_until:
        return None
    try:
        client = _get_redis()
        now_wall = time.time()
        pipe = client.pipeline()
        pipe.zremrangebyscore(key, 0, now_wall - window_seconds)
        pipe.zadd(key, {f"{now_wall:.6f}:{uuid.uuid4().hex}": now_wall})
        pipe.zcard(key)
        pipe.expire(key, window_seconds + 1)
        results = pipe.execute()
        count = int(results[2])
        allowed = count <= limit
        retry_after = window_seconds if not allowed else 0
        return allowed, max(0, limit - count), retry_after
    except Exception:
        _redis_unavailable_until = time.monotonic() + 30.0
        return None


def _check_memory(key: str, limit: int, window_seconds: float, now: float) -> tuple[bool, int, int]:
    cutoff = now - window_seconds
    with _lock:
        bucket = [ts for ts in _memory_windows.get(key, []) if ts > cutoff]
        bucket.append(now)
        _memory_windows[key] = bucket
        if len(_memory_windows) > 10_000:
            stale = [k for k, values in _memory_windows.items() if not values or values[-1] <= cutoff]
            for k in stale:
                _memory_windows.pop(k, None)
        count = len(bucket)
        allowed = count <= limit
        retry_after = max(1, int(bucket[0] + window_seconds - now)) if not allowed else 0
        return allowed, max(0, limit - count), retry_after


def enforce_rate_limit(
    request: Request,
    *,
    scope: str,
    limit: int,
    window_seconds: int,
    identity: str | None = None,
) -> None:
    if not settings.RATE_LIMIT_ENABLED:
        return
    raw_identity = identity if identity is not None else default_identity(request, "user")
    full_key = f"ratelimit:{scope}:{_identity_hash(raw_identity)}"

    result = _check_redis(full_key, limit, window_seconds)
    if result is None:
        allowed, remaining, retry_after = _check_memory(full_key, limit, window_seconds, time.monotonic())
    else:
        allowed, remaining, retry_after = result

    request.state.rate_limit_limit = limit
    request.state.rate_limit_remaining = remaining
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded. Please try again later.",
            headers={
                "Retry-After": str(max(1, retry_after)),
                "X-RateLimit-Limit": str(limit),
                "X-RateLimit-Remaining": "0",
            },
        )


def rate_limit(
    *,
    scope: str,
    limit: int,
    window_seconds: int,
    key_func: Callable[[Request], str] | None = None,
) -> Callable[[Request], None]:
    """FastAPI dependency factory for rate limiting an endpoint."""

    def dependency(request: Request) -> None:
        identity = key_func(request) if key_func is not None else None
        enforce_rate_limit(
            request,
            scope=scope,
            limit=limit,
            window_seconds=window_seconds,
            identity=identity,
        )

    return dependency
