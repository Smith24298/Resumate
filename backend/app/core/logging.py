"""Structured JSON logging configuration and request-log redaction helpers."""

from __future__ import annotations

import json
import logging
import re
from datetime import UTC, datetime
from typing import Any

_SENSITIVE_PATH_RE = re.compile(r"(/api/v1/public/shares/)[^/?\s]+")
_FRONTEND_SHARE_RE = re.compile(r"(/share/)[^/?\s]+")
_SENSITIVE_QUERY_RE = re.compile(r"(token=)[^&\s]+", re.IGNORECASE)


def redact_path(path: str) -> str:
    """Redact capability share tokens from URLs before logging."""

    redacted = _SENSITIVE_PATH_RE.sub(r"\1[redacted]", path)
    redacted = _FRONTEND_SHARE_RE.sub(r"\1[redacted]", redacted)
    return _SENSITIVE_QUERY_RE.sub(r"\1[redacted]", redacted)


class JsonLogFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "timestamp": datetime.now(UTC).isoformat(timespec="milliseconds"),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        for key in ("request_id", "method", "path", "status_code", "duration_ms"):
            value = getattr(record, key, None)
            if value is not None:
                payload[key] = value
        if record.exc_info and record.exc_info[0] is not None:
            payload["error_type"] = record.exc_info[0].__name__
        return json.dumps(payload, ensure_ascii=False, default=str)


def get_http_logger() -> logging.Logger:
    logger = logging.getLogger("resumate.http")
    if not getattr(logger, "_resumate_json_configured", False):
        handler = logging.StreamHandler()
        handler.setFormatter(JsonLogFormatter())
        logger.addHandler(handler)
        logger.setLevel(logging.INFO)
        logger.propagate = False
        logger._resumate_json_configured = True  # type: ignore[attr-defined]
    return logger
