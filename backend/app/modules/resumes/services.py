from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.resumes.models import Resume
from app.modules.resumes.schemas import ResumeCreate, ResumeUpdate


class ResumeNotFoundError(Exception):
    """Raised when a resume does not exist for the requesting user."""


def list_resumes(db: Session, user_id: UUID) -> list[Resume]:
    return list(
        db.scalars(
            select(Resume)
            .where(Resume.user_id == user_id)
            .order_by(Resume.updated_at.desc(), Resume.id.desc())
        )
    )


def create_resume(
    db: Session,
    user_id: UUID,
    payload: ResumeCreate,
) -> Resume:
    resume = Resume(
        user_id=user_id,
        title=payload.title,
        content=payload.content,
    )
    db.add(resume)
    db.commit()
    db.refresh(resume)
    return resume


def get_owned_resume(
    db: Session,
    user_id: UUID,
    resume_id: UUID,
) -> Resume:
    resume = db.scalar(
        select(Resume).where(
            Resume.id == resume_id,
            Resume.user_id == user_id,
        )
    )
    if resume is None:
        raise ResumeNotFoundError
    return resume


def update_resume(
    db: Session,
    user_id: UUID,
    resume_id: UUID,
    payload: ResumeUpdate,
) -> Resume:
    resume = get_owned_resume(db, user_id, resume_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(resume, field, value)
    db.commit()
    db.refresh(resume)
    return resume


def delete_resume(db: Session, user_id: UUID, resume_id: UUID) -> None:
    resume = get_owned_resume(db, user_id, resume_id)
    db.delete(resume)
    db.commit()
