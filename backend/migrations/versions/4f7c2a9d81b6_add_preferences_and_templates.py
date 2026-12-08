"""add user preferences and resume template registry

Revision ID: 4f7c2a9d81b6
Revises: 57b9ad215766
Create Date: 2026-12-08 10:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "4f7c2a9d81b6"
down_revision: str | Sequence[str] | None = "57b9ad215766"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add per-user preferences and the database-backed template registry."""

    op.create_table(
        "user_preferences",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column(
            "theme",
            sa.Enum(
                "light",
                "dark",
                "system",
                name="theme_preference",
                native_enum=False,
                create_constraint=True,
                length=16,
            ),
            server_default=sa.text("'system'"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id"),
    )

    # Existing accounts receive the safe default without affecting new rows.
    op.execute(
        """
        INSERT INTO user_preferences (user_id, theme)
        SELECT id, 'system' FROM users
        ON CONFLICT (user_id) DO NOTHING
        """
    )

    op.create_table(
        "resume_templates",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("slug", sa.String(length=100), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("category", sa.String(length=50), nullable=False),
        sa.Column(
            "preview",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            "config",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            "is_active",
            sa.Boolean(),
            server_default=sa.text("true"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_resume_templates_slug"),
        "resume_templates",
        ["slug"],
        unique=True,
    )

    # Exactly three active templates. Slugs are the stable contract consumed by
    # the frontend component map; re-running this statement is a no-op.
    op.execute(
        """
        INSERT INTO resume_templates
            (id, name, slug, description, category, preview, config, is_active)
        VALUES
            (
                '00000000-0000-4000-8000-000000000001'::uuid,
                'Minimal ATS',
                'minimal-ats',
                'A single-column, parser-friendly layout built for applicant tracking systems.',
                'ATS',
                '{"layout":"single-column","tone":"restrained","audience":"all roles"}'::jsonb,
                '{"layout":"single-column","fontSize": 10,"margin":"normal","accent":"#176F62"}'::jsonb,
                true
            ),
            (
                '00000000-0000-4000-8000-000000000002'::uuid,
                'Professional',
                'professional',
                'A balanced, classic layout for experienced professionals.',
                'Professional',
                '{"layout":"classic","tone":"formal","audience":"experienced professionals"}'::jsonb,
                '{"layout":"classic","fontSize": 10,"margin":"normal","accent":"#176F62"}'::jsonb,
                true
            ),
            (
                '00000000-0000-4000-8000-000000000003'::uuid,
                'Technical / Student',
                'technical',
                'A structured layout that gives projects, skills, and education room to breathe.',
                'Technical',
                '{"layout":"structured","tone":"modern","audience":"students and technical roles"}'::jsonb,
                '{"layout":"structured","fontSize": 10,"margin":"normal","accent":"#176F62"}'::jsonb,
                true
            )
        ON CONFLICT (slug) DO NOTHING
        """
    )


def downgrade() -> None:
    """Remove the template registry and user preferences."""

    op.drop_index(op.f("ix_resume_templates_slug"), table_name="resume_templates")
    op.drop_table("resume_templates")
    op.drop_table("user_preferences")
