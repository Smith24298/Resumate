"""Canonical hashing helpers for immutable resume snapshots."""

from __future__ import annotations

import hashlib
import json
from typing import Any


def canonical_json_dumps(value: Any) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False)


def document_content_hash(content: dict[str, Any]) -> str:
    """SHA-256 hash of canonical resume document JSON (content-only)."""
    return hashlib.sha256(canonical_json_dumps(content).encode("utf-8")).hexdigest()


def snapshot_hash(title: str, content: dict[str, Any]) -> str:
    """SHA-256 hash of title + content used to deduplicate saved versions."""
    return hashlib.sha256(canonical_json_dumps({"title": title, "content": content}).encode("utf-8")).hexdigest()
