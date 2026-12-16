"""Celery application bound to Redis.

No tasks are registered yet; queue-backed work is future scope. Request paths do
not import this module.
"""

from celery import Celery

from app.core.config import settings

celery_app = Celery(
    "resumate",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
)
