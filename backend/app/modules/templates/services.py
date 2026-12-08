"""Template registry queries and idempotent default seeding."""

from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.templates.models import ResumeTemplate

DEFAULT_TEMPLATES: tuple[dict[str, Any], ...] = (
    {
        "name": "Minimal ATS",
        "slug": "minimal-ats",
        "description": (
            "A single-column, parser-friendly layout built for applicant "
            "tracking systems."
        ),
        "category": "ATS",
        "preview": {
            "layout": "single-column",
            "tone": "restrained",
            "audience": "all roles",
        },
        "config": {
            "layout": "single-column",
            "fontSize": 10,
            "margin": "normal",
            "accent": "#176F62",
        },
    },
    {
        "name": "Professional",
        "slug": "professional",
        "description": "A balanced, classic layout for experienced professionals.",
        "category": "Professional",
        "preview": {
            "layout": "classic",
            "tone": "formal",
            "audience": "experienced professionals",
        },
        "config": {
            "layout": "classic",
            "fontSize": 10,
            "margin": "normal",
            "accent": "#176F62",
        },
    },
    {
        "name": "Technical / Student",
        "slug": "technical",
        "description": (
            "A structured layout that gives projects, skills, and education "
            "room to breathe."
        ),
        "category": "Technical",
        "preview": {
            "layout": "structured",
            "tone": "modern",
            "audience": "students and technical roles",
        },
        "config": {
            "layout": "structured",
            "fontSize": 10,
            "margin": "normal",
            "accent": "#176F62",
        },
    },
)


def seed_default_templates(db: Session) -> int:
    """Insert the three product templates if their slugs are absent.

    Returns the number of rows created so callers can log/assert. Running this
    repeatedly is a no-op; slug is the stable identifier.
    """

    existing = set(db.scalars(select(ResumeTemplate.slug)).all())
    created = 0

    for template in DEFAULT_TEMPLATES:
        if template["slug"] in existing:
            continue
        db.add(ResumeTemplate(**template))
        created += 1

    if created:
        db.commit()

    return created


def list_active_templates(db: Session) -> list[ResumeTemplate]:
    """Return active templates in a stable presentation order."""

    statement = (
        select(ResumeTemplate)
        .where(ResumeTemplate.is_active.is_(True))
        .order_by(ResumeTemplate.name.asc())
    )

    return list(db.scalars(statement).all())
