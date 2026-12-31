"""Ownership-scoped resume persistence.

Routes pass the authenticated user id; these helpers query and mutate only rows
owned by that user. Commit boundaries live here so route handlers stay
HTTP-focused. Version snapshots are flushed into the same transaction so a
resume and its initial version are always committed atomically.
"""

import copy
from typing import Literal
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.resumes.models import Resume
from app.modules.resumes.schemas import ResumeCreate, ResumeUpdate
from app.modules.resumes.security import ensure_resume_owner
from app.modules.versions.models import VersionSourceType
from app.modules.versions.services import create_version_snapshot, maybe_create_autosave_version

ResumeSortOrder = Literal[
    "updated_desc",
    "updated_asc",
    "created_desc",
    "created_asc",
    "title_asc",
    "title_desc",
]


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def create_resume(
    db: Session,
    user_id: UUID,
    payload: ResumeCreate,
    *,
    source_type: VersionSourceType | str = VersionSourceType.MANUAL,
    change_summary: str | None = None,
) -> Resume:
    """Create a new resume and its initial immutable version snapshot."""

    resume = Resume(
        user_id=user_id,
        title=payload.title,
        content=payload.content,
    )

    db.add(resume)
    db.flush()
    create_version_snapshot(
        db,
        resume,
        source_type=source_type,
        change_summary=change_summary or "Resume created",
        deduplicate=False,
    )
    db.commit()
    db.refresh(resume)

    return resume


def get_user_resumes(
    db: Session,
    user_id: UUID,
    *,
    q: str | None = None,
    sort: ResumeSortOrder = "updated_desc",
) -> list[Resume]:
    """Return resumes belonging to the authenticated user with optional search/sort."""

    statement = select(Resume).where(Resume.user_id == user_id)
    needle = (q or "").strip()
    if needle:
        statement = statement.where(Resume.title.ilike(f"%{_escape_like(needle)}%", escape="\\"))

    order_map = {
        "updated_desc": Resume.updated_at.desc(),
        "updated_asc": Resume.updated_at.asc(),
        "created_desc": Resume.created_at.desc(),
        "created_asc": Resume.created_at.asc(),
        "title_asc": Resume.title.asc(),
        "title_desc": Resume.title.desc(),
    }
    statement = statement.order_by(order_map.get(sort, Resume.updated_at.desc()), Resume.id.desc())
    return list(db.scalars(statement).all())


def get_resume(
    db: Session,
    resume_id: UUID,
    user_id: UUID,
) -> Resume:
    """Retrieve a resume after verifying ownership."""

    resume = db.get(Resume, resume_id)

    return ensure_resume_owner(resume, user_id)


def update_resume(
    db: Session,
    resume_id: UUID,
    user_id: UUID,
    payload: ResumeUpdate,
) -> Resume:
    """Partially update an owned resume (auto-checkpointing content changes)."""

    resume = get_resume(db, resume_id, user_id)

    update_data = payload.model_dump(exclude_unset=True)
    content_changed = "content" in update_data and update_data["content"] != resume.content

    for field, value in update_data.items():
        setattr(resume, field, value)

    if content_changed:
        db.flush()
        maybe_create_autosave_version(db, resume)

    db.commit()
    db.refresh(resume)

    return resume


def unique_resume_title(db: Session, user_id: UUID, base_title: str) -> str:
    """Return an unused title for `user_id`, appending ' 2', ' 3', ... as needed."""

    existing = set(db.scalars(select(Resume.title).where(Resume.user_id == user_id)).all())
    clean_base = (base_title.strip() or "Untitled resume")[:255]
    if clean_base not in existing:
        return clean_base
    suffix = 2
    while True:
        candidate = f"{clean_base[:250]} {suffix}"[:255]
        if candidate not in existing:
            return candidate
        suffix += 1


def duplicate_resume(
    db: Session,
    resume_id: UUID,
    user_id: UUID,
    *,
    title: str | None = None,
) -> Resume:
    """Atomically duplicate an owned resume and record its initial version."""

    source = get_resume(db, resume_id, user_id)
    base = title.strip() if title and title.strip() else f"{source.title} (copy)"
    new_title = unique_resume_title(db, user_id, base)

    content = copy.deepcopy(source.content)
    if isinstance(content.get("meta"), dict):
        content["meta"] = {**content["meta"], "title": new_title}

    duplicate = Resume(user_id=user_id, title=new_title, content=content)
    db.add(duplicate)
    db.flush()
    create_version_snapshot(
        db,
        duplicate,
        source_type=VersionSourceType.MANUAL,
        change_summary=f"Duplicated from {source.title}",
        deduplicate=False,
    )
    db.commit()
    db.refresh(duplicate)
    return duplicate


def delete_resume(
    db: Session,
    resume_id: UUID,
    user_id: UUID,
) -> None:
    """Delete an owned resume."""

    resume = get_resume(db, resume_id, user_id)

    db.delete(resume)
    db.commit()
