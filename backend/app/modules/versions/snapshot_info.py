"""Serialization helpers for version snapshot summaries and details."""

from __future__ import annotations

from typing import Any

from app.modules.versions.hashing import snapshot_hash
from app.modules.versions.models import ResumeVersion


def version_summary_dict(
    version: ResumeVersion,
    current_resume_hash: str | None = None,
) -> dict[str, Any]:
    """Return the canonical ``VersionSummary`` payload for a snapshot row."""

    digest = current_resume_hash if current_resume_hash is not None else snapshot_hash(version.title, version.content)
    source = version.source_type
    source_value = source.value if hasattr(source, "value") else str(source)
    return {
        "id": version.id,
        "resume_id": version.resume_id,
        "version_number": version.version_number,
        "source_type": source_value,
        "change_summary": version.change_summary,
        "title": version.title,
        "content_hash": version.content_hash,
        "restored_from_version_id": version.restored_from_version_id,
        "created_at": version.created_at,
        "is_current": version.content_hash == digest,
    }


def version_detail_dict(
    version: ResumeVersion,
    *,
    current_resume_hash: str | None = None,
    restored_from_version_number: int | None = None,
    created: bool = True,
) -> dict[str, Any]:
    """Return the canonical ``VersionDetail`` payload for a snapshot row."""

    return {
        **version_summary_dict(version, current_resume_hash),
        "content": version.content,
        "restored_from_version_number": restored_from_version_number,
        "created": created,
    }
