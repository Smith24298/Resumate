"""Service helpers for job application tracking."""

from __future__ import annotations

import csv
import io
from collections import defaultdict
from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import Select, case, func, or_, select
from sqlalchemy.orm import Session

from app.modules.applications.models import (
    ApplicationContact,
    ApplicationStage,
    ApplicationStageEvent,
    ApplicationTask,
    BOARD_STAGE_ORDER,
    JobApplication,
    STAGE_LABELS,
)
from app.modules.applications.schemas import (
    ApplicationCreateRequest,
    ApplicationDetail,
    ApplicationSummary,
    ApplicationUpdateRequest,
    ContactResponse,
    TaskResponse,
    TaskWithApplication,
)
from app.modules.resumes.models import Resume

POST_APPLIED_STAGES = {
    ApplicationStage.SCREENING.value,
    ApplicationStage.INTERVIEW.value,
    ApplicationStage.OFFER.value,
    ApplicationStage.REJECTED.value,
}
INTERVIEW_OR_OFFER_STAGES = {ApplicationStage.INTERVIEW.value, ApplicationStage.OFFER.value}
OFFER_STAGE = {ApplicationStage.OFFER.value}
RESPONSE_STAGES = POST_APPLIED_STAGES
BOARD_STAGE_VALUES = [stage.value for stage in BOARD_STAGE_ORDER]


def _as_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def _utcnow() -> datetime:
    return datetime.now(UTC)


def _escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _stage_value(stage: ApplicationStage | str) -> str:
    return stage.value if isinstance(stage, ApplicationStage) else str(stage)


def _is_overdue_task(task: ApplicationTask, *, now: datetime | None = None) -> bool:
    reference = now or _utcnow()
    due_at = _as_utc(task.due_at)
    return task.completed_at is None and due_at is not None and due_at < reference


def _is_completed(task: ApplicationTask) -> bool:
    return task.completed_at is not None


def get_owned_application_or_404(db: Session, *, application_id: UUID, user_id: UUID) -> JobApplication:
    application = db.scalar(
        select(JobApplication).where(JobApplication.id == application_id, JobApplication.user_id == user_id)
    )
    if application is None:
        raise HTTPException(status_code=404, detail="Application not found.")
    return application


def get_owned_resume_or_404(db: Session, *, resume_id: UUID, user_id: UUID) -> Resume:
    resume = db.scalar(select(Resume).where(Resume.id == resume_id, Resume.user_id == user_id))
    if resume is None:
        raise HTTPException(status_code=404, detail="Resume not found.")
    return resume


def _task_counts_for_applications(db: Session, *, application_ids: list[UUID]) -> dict[UUID, tuple[int, int]]:
    if not application_ids:
        return {}
    now = _utcnow()
    rows = db.execute(
        select(
            ApplicationTask.application_id,
            func.count(ApplicationTask.id),
            func.sum(
                case(
                    (
                        (ApplicationTask.completed_at.is_(None))
                        & (ApplicationTask.due_at.is_not(None))
                        & (ApplicationTask.due_at < now),
                        1,
                    ),
                    else_=0,
                )
            ),
        )
        .where(ApplicationTask.application_id.in_(application_ids), ApplicationTask.completed_at.is_(None))
        .group_by(ApplicationTask.application_id)
    ).all()
    counts: dict[UUID, tuple[int, int]] = {}
    for application_id, open_count, overdue_count in rows:
        counts[application_id] = (int(open_count or 0), int(overdue_count or 0))
    return counts


def build_application_summary(application: JobApplication, *, open_tasks_count: int = 0, overdue_tasks_count: int = 0) -> ApplicationSummary:
    return ApplicationSummary(
        id=application.id,
        user_id=application.user_id,
        company=application.company,
        role_title=application.role_title,
        location=application.location,
        work_arrangement=application.work_arrangement,
        stage=_stage_value(application.stage),
        priority=application.priority.value if hasattr(application.priority, "value") else str(application.priority),
        applied_at=application.applied_at,
        salary_min=application.salary_min,
        salary_max=application.salary_max,
        currency=application.currency,
        source_url=application.source_url,
        job_posting_id=application.job_posting_id,
        resume_id=application.resume_id,
        next_action_at=application.next_action_at,
        next_action_label=application.next_action_label,
        archived=application.archived,
        open_tasks_count=open_tasks_count,
        overdue_tasks_count=overdue_tasks_count,
        created_at=application.created_at,
        updated_at=application.updated_at,
    )


def build_task_response(task: ApplicationTask) -> TaskResponse:
    now = _utcnow()
    return TaskResponse(
        id=task.id,
        application_id=task.application_id,
        title=task.title,
        kind=task.kind.value if hasattr(task.kind, "value") else str(task.kind),
        priority=task.priority.value if hasattr(task.priority, "value") else str(task.priority),
        due_at=task.due_at,
        completed_at=task.completed_at,
        is_completed=_is_completed(task),
        is_overdue=_is_overdue_task(task, now=now),
        notes=task.notes,
        created_at=task.created_at,
        updated_at=task.updated_at,
    )


def build_contact_response(contact: ApplicationContact) -> ContactResponse:
    return ContactResponse(
        id=contact.id,
        application_id=contact.application_id,
        name=contact.name,
        role=contact.role,
        email=contact.email,
        phone=contact.phone,
        linkedin_url=contact.linkedin_url,
        notes=contact.notes,
        created_at=contact.created_at,
        updated_at=contact.updated_at,
    )


def build_application_detail(db: Session, application: JobApplication) -> ApplicationDetail:
    counts = _task_counts_for_applications(db, application_ids=[application.id]).get(application.id, (0, 0))
    tasks = list(
        db.scalars(
            select(ApplicationTask)
            .where(ApplicationTask.application_id == application.id, ApplicationTask.user_id == application.user_id)
            .order_by(
                case((ApplicationTask.completed_at.is_(None), 0), else_=1),
                ApplicationTask.due_at.is_(None),
                ApplicationTask.due_at.asc(),
                ApplicationTask.created_at.asc(),
            )
        ).all()
    )
    contacts = list(
        db.scalars(
            select(ApplicationContact)
            .where(ApplicationContact.application_id == application.id, ApplicationContact.user_id == application.user_id)
            .order_by(ApplicationContact.created_at.asc(), ApplicationContact.id.asc())
        ).all()
    )
    summary = build_application_summary(application, open_tasks_count=counts[0], overdue_tasks_count=counts[1])
    return ApplicationDetail(
        **summary.model_dump(),
        notes=application.notes,
        tasks=[build_task_response(task) for task in tasks],
        contacts=[build_contact_response(contact) for contact in contacts],
    )


def list_applications(
    db: Session,
    *,
    user_id: UUID,
    stage: ApplicationStage | None = None,
    q: str | None = None,
    include_archived: bool = False,
    archived_only: bool = False,
    limit: int = 100,
    offset: int = 0,
) -> list[ApplicationSummary]:
    statement = select(JobApplication).where(JobApplication.user_id == user_id)
    if stage is not None:
        statement = statement.where(JobApplication.stage == stage)
    if archived_only:
        statement = statement.where(JobApplication.archived.is_(True))
    elif not include_archived:
        statement = statement.where(JobApplication.archived.is_(False))
    if q and q.strip():
        pattern = f"%{_escape_like(q.strip().lower())}%"
        statement = statement.where(
            or_(
                func.lower(JobApplication.company).like(pattern, escape="\\"),
                func.lower(JobApplication.role_title).like(pattern, escape="\\"),
                func.lower(JobApplication.notes).like(pattern, escape="\\"),
            )
        )
    statement = statement.order_by(JobApplication.updated_at.desc(), JobApplication.id.desc()).limit(limit).offset(offset)
    applications = list(db.scalars(statement).all())
    counts = _task_counts_for_applications(db, application_ids=[app.id for app in applications])
    return [
        build_application_summary(
            application,
            open_tasks_count=counts.get(application.id, (0, 0))[0],
            overdue_tasks_count=counts.get(application.id, (0, 0))[1],
        )
        for application in applications
    ]


def _initial_applied_at(*, stage: ApplicationStage, applied_at: datetime | None) -> datetime | None:
    if applied_at is not None:
        return _as_utc(applied_at)
    if stage != ApplicationStage.SAVED:
        return _utcnow()
    return None


def create_application(db: Session, *, user_id: UUID, payload: ApplicationCreateRequest) -> JobApplication:
    if payload.resume_id is not None:
        get_owned_resume_or_404(db, resume_id=payload.resume_id, user_id=user_id)

    application = JobApplication(
        user_id=user_id,
        company=payload.company,
        role_title=payload.role_title,
        location=payload.location,
        work_arrangement=payload.work_arrangement,
        stage=payload.stage,
        priority=payload.priority,
        applied_at=_initial_applied_at(stage=payload.stage, applied_at=payload.applied_at),
        salary_min=payload.salary_min,
        salary_max=payload.salary_max,
        currency=payload.currency,
        source_url=payload.source_url,
        job_posting_id=payload.job_posting_id,
        resume_id=payload.resume_id,
        notes=payload.notes,
        next_action_at=payload.next_action_at,
        next_action_label=payload.next_action_label,
        archived=payload.archived,
    )
    db.add(application)
    db.flush()
    db.add(
        ApplicationStageEvent(
            application_id=application.id,
            user_id=user_id,
            from_stage=None,
            to_stage=_stage_value(application.stage),
            note=payload.stage_note,
        )
    )
    db.commit()
    db.refresh(application)
    return application


def _apply_stage_transition(
    db: Session,
    *,
    application: JobApplication,
    to_stage: ApplicationStage,
    note: str,
    user_id: UUID,
) -> bool:
    from_stage = _stage_value(application.stage)
    next_stage = _stage_value(to_stage)
    if from_stage == next_stage:
        return False
    application.stage = to_stage
    if from_stage == ApplicationStage.SAVED.value and next_stage == ApplicationStage.APPLIED.value and application.applied_at is None:
        application.applied_at = _utcnow()
    db.add(
        ApplicationStageEvent(
            application_id=application.id,
            user_id=user_id,
            from_stage=from_stage,
            to_stage=next_stage,
            note=note,
        )
    )
    return True


def update_application(
    db: Session,
    *,
    application: JobApplication,
    payload: ApplicationUpdateRequest,
    user_id: UUID,
) -> JobApplication:
    data = payload.model_dump(exclude_unset=True)
    stage_note = str(data.pop("stage_note", "") or "")

    if "resume_id" in data and data["resume_id"] is not None:
        get_owned_resume_or_404(db, resume_id=data["resume_id"], user_id=user_id)

    # Merge-check salary range for partial PATCH.
    next_salary_min = data["salary_min"] if "salary_min" in data else application.salary_min
    next_salary_max = data["salary_max"] if "salary_max" in data else application.salary_max
    if next_salary_min is not None and next_salary_max is not None and next_salary_min > next_salary_max:
        raise HTTPException(status_code=422, detail="salary_min cannot be greater than salary_max.")

    next_stage = data.pop("stage", None)
    for field_name, value in data.items():
        setattr(application, field_name, value)

    if next_stage is not None:
        _apply_stage_transition(db, application=application, to_stage=next_stage, note=stage_note, user_id=user_id)

    application.updated_at = _utcnow()
    db.add(application)
    db.commit()
    db.refresh(application)
    return application


def change_application_stage(
    db: Session,
    *,
    application: JobApplication,
    to_stage: ApplicationStage,
    note: str,
    user_id: UUID,
) -> JobApplication:
    changed = _apply_stage_transition(db, application=application, to_stage=to_stage, note=note, user_id=user_id)
    if changed:
        application.updated_at = _utcnow()
        db.add(application)
        db.commit()
        db.refresh(application)
    return application


def delete_application(db: Session, *, application: JobApplication) -> None:
    db.delete(application)
    db.commit()


def list_stage_events(db: Session, *, application: JobApplication) -> list[ApplicationStageEvent]:
    return list(
        db.scalars(
            select(ApplicationStageEvent)
            .where(ApplicationStageEvent.application_id == application.id)
            .order_by(ApplicationStageEvent.created_at.desc(), ApplicationStageEvent.id.desc())
        ).all()
    )


def create_task(db: Session, *, application: JobApplication, user_id: UUID, title: str, kind, priority, due_at, notes: str) -> ApplicationTask:
    task = ApplicationTask(
        application_id=application.id,
        user_id=user_id,
        title=title,
        kind=kind,
        priority=priority,
        due_at=due_at,
        notes=notes,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


def get_owned_task_or_404(db: Session, *, task_id: UUID, user_id: UUID) -> ApplicationTask:
    task = db.scalar(select(ApplicationTask).where(ApplicationTask.id == task_id, ApplicationTask.user_id == user_id))
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found.")
    return task


def list_tasks_for_application(db: Session, *, application: JobApplication) -> list[ApplicationTask]:
    return list(
        db.scalars(
            select(ApplicationTask)
            .where(ApplicationTask.application_id == application.id, ApplicationTask.user_id == application.user_id)
            .order_by(
                case((ApplicationTask.completed_at.is_(None), 0), else_=1),
                ApplicationTask.due_at.is_(None),
                ApplicationTask.due_at.asc(),
                ApplicationTask.created_at.asc(),
            )
        ).all()
    )


def update_task(db: Session, *, task: ApplicationTask, data: dict) -> ApplicationTask:
    if "title" in data:
        task.title = data["title"]
    if "kind" in data:
        task.kind = data["kind"]
    if "priority" in data:
        task.priority = data["priority"]
    if "due_at" in data:
        task.due_at = data["due_at"]
    if "notes" in data:
        task.notes = data["notes"]
    if "completed" in data:
        completed = bool(data["completed"])
        if completed and task.completed_at is None:
            task.completed_at = _utcnow()
        elif not completed:
            task.completed_at = None
    task.updated_at = _utcnow()
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


def delete_task(db: Session, *, task: ApplicationTask) -> None:
    db.delete(task)
    db.commit()


def list_tasks(
    db: Session,
    *,
    user_id: UUID,
    completed: bool | None = None,
    application_id: UUID | None = None,
) -> list[TaskWithApplication]:
    if application_id is not None:
        get_owned_application_or_404(db, application_id=application_id, user_id=user_id)
    statement = (
        select(ApplicationTask, JobApplication)
        .join(JobApplication, JobApplication.id == ApplicationTask.application_id)
        .where(ApplicationTask.user_id == user_id, JobApplication.user_id == user_id)
    )
    if application_id is not None:
        statement = statement.where(ApplicationTask.application_id == application_id)
    if completed is True:
        statement = statement.where(ApplicationTask.completed_at.is_not(None))
    elif completed is False:
        statement = statement.where(ApplicationTask.completed_at.is_(None))
    statement = statement.order_by(
        case((ApplicationTask.completed_at.is_(None), 0), else_=1),
        ApplicationTask.due_at.is_(None),
        ApplicationTask.due_at.asc(),
        ApplicationTask.created_at.desc(),
    )
    rows = db.execute(statement).all()
    result: list[TaskWithApplication] = []
    for task, application in rows:
        base = build_task_response(task)
        result.append(
            TaskWithApplication(
                **base.model_dump(),
                company=application.company,
                role_title=application.role_title,
                application_stage=_stage_value(application.stage),
            )
        )
    return result


def list_upcoming_tasks(db: Session, *, user_id: UUID, days: int = 14) -> list[TaskWithApplication]:
    now = _utcnow()
    upper = now + timedelta(days=days)
    statement = (
        select(ApplicationTask, JobApplication)
        .join(JobApplication, JobApplication.id == ApplicationTask.application_id)
        .where(
            ApplicationTask.user_id == user_id,
            JobApplication.user_id == user_id,
            JobApplication.archived.is_(False),
            ApplicationTask.completed_at.is_(None),
            ApplicationTask.due_at.is_not(None),
            ApplicationTask.due_at <= upper,
        )
        .order_by(ApplicationTask.due_at.asc(), ApplicationTask.created_at.asc())
    )
    rows = db.execute(statement).all()
    result: list[TaskWithApplication] = []
    for task, application in rows:
        base = build_task_response(task)
        result.append(
            TaskWithApplication(
                **base.model_dump(),
                company=application.company,
                role_title=application.role_title,
                application_stage=_stage_value(application.stage),
            )
        )
    return result


def create_contact(
    db: Session,
    *,
    application: JobApplication,
    user_id: UUID,
    name: str,
    role: str,
    email: str,
    phone: str,
    linkedin_url: str,
    notes: str,
) -> ApplicationContact:
    contact = ApplicationContact(
        application_id=application.id,
        user_id=user_id,
        name=name,
        role=role,
        email=email,
        phone=phone,
        linkedin_url=linkedin_url,
        notes=notes,
    )
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return contact


def get_owned_contact_or_404(db: Session, *, contact_id: UUID, user_id: UUID) -> ApplicationContact:
    contact = db.scalar(
        select(ApplicationContact).where(ApplicationContact.id == contact_id, ApplicationContact.user_id == user_id)
    )
    if contact is None:
        raise HTTPException(status_code=404, detail="Contact not found.")
    return contact


def list_contacts_for_application(db: Session, *, application: JobApplication) -> list[ApplicationContact]:
    return list(
        db.scalars(
            select(ApplicationContact)
            .where(ApplicationContact.application_id == application.id, ApplicationContact.user_id == application.user_id)
            .order_by(ApplicationContact.created_at.asc(), ApplicationContact.id.asc())
        ).all()
    )


def update_contact(db: Session, *, contact: ApplicationContact, data: dict) -> ApplicationContact:
    for field_name in ("name", "role", "email", "phone", "linkedin_url", "notes"):
        if field_name in data:
            setattr(contact, field_name, data[field_name])
    contact.updated_at = _utcnow()
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return contact


def delete_contact(db: Session, *, contact: ApplicationContact) -> None:
    db.delete(contact)
    db.commit()


def _csv_safe(value: object) -> str | int | float:
    if value is None:
        return ""
    if isinstance(value, (int, float)):
        return value
    text = str(value)
    stripped = text.lstrip()
    if stripped.startswith(("=", "+", "-", "@")):
        return "'" + text
    return text


def export_applications_csv(db: Session, *, user_id: UUID) -> str:
    applications = list(
        db.scalars(
            select(JobApplication)
            .where(JobApplication.user_id == user_id)
            .order_by(JobApplication.created_at.desc(), JobApplication.id.desc())
        ).all()
    )
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "Company",
            "Role Title",
            "Stage",
            "Priority",
            "Location",
            "Work Arrangement",
            "Applied At",
            "Next Action At",
            "Next Action",
            "Salary Min",
            "Salary Max",
            "Currency",
            "Source URL",
            "Resume ID",
            "Archived",
            "Notes",
        ]
    )
    for app in applications:
        writer.writerow(
            [
                _csv_safe(app.company),
                _csv_safe(app.role_title),
                _csv_safe(_stage_value(app.stage)),
                _csv_safe(app.priority.value if hasattr(app.priority, "value") else str(app.priority)),
                _csv_safe(app.location),
                _csv_safe(app.work_arrangement),
                _csv_safe(app.applied_at.isoformat() if app.applied_at else ""),
                _csv_safe(app.next_action_at.isoformat() if app.next_action_at else ""),
                _csv_safe(app.next_action_label),
                app.salary_min if app.salary_min is not None else "",
                app.salary_max if app.salary_max is not None else "",
                _csv_safe(app.currency),
                _csv_safe(app.source_url or ""),
                _csv_safe(str(app.resume_id) if app.resume_id else ""),
                "true" if app.archived else "false",
                _csv_safe(app.notes),
            ]
        )
    return output.getvalue()
