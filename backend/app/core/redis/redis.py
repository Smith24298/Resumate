"""Shared Redis client for future cache/queue work.

Current request paths do not use this client; it exists so background services
can share one configured connection.
"""

from redis import Redis

from app.core.config import settings

redis_client = Redis.from_url(
    settings.REDIS_URL,
    decode_responses=True,
)
