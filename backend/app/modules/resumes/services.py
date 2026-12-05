"""Ownership-scoped resume persistence.

Routes pass the authenticated user id; these helpers query and mutate only rows
owned by that user. Commit boundaries live here so route handlers stay
HTTP-focused.
"""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.resumes.models import Resume
from app.modules.resumes.schemas import ResumeCreate, ResumeUpdate
from app.modules.resumes.security import ensure_resume_owner


def create_resume(
    db: Session,
    user_id: UUID,
    payload: ResumeCreate,
) -> Resume:
    """Create a new resume for the authenticated user."""

    resume = Resume(
        user_id=user_id,
        title=payload.title,
        content=payload.content,
    )

    db.add(resume)
    db.commit()
    db.refresh(resume)

    return resume


def get_user_resumes(
    db: Session,
    user_id: UUID,
) -> list[Resume]:
    """Return all resumes belonging to the authenticated user."""

    statement = (
        select(Resume)
        .where(Resume.user_id == user_id)
        .order_by(Resume.updated_at.desc())
    )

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
    """Partially update an owned resume."""

    resume = get_resume(db, resume_id, user_id)

    update_data = payload.model_dump(exclude_unset=True)

    for field, value in update_data.items():
        setattr(resume, field, value)

    db.commit()
    db.refresh(resume)

    return resume


def delete_resume(
    db: Session,
    resume_id: UUID,
    user_id: UUID,
) -> None:
    """Delete an owned resume."""

    resume = get_resume(db, resume_id, user_id)

    db.delete(resume)
    db.commit()
