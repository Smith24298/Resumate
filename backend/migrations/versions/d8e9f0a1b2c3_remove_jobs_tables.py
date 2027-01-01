"""remove jobs tables

Revision ID: d8e9f0a1b2c3
Revises: a7b3c9d1e2f4
Create Date: 2027-01-01 12:00:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "d8e9f0a1b2c3"
down_revision: Union[str, Sequence[str], None] = "a7b3c9d1e2f4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Drop jobs tables."""
    # Drop indexes first. `if_exists=True` keeps this migration runnable on an
    # empty database where no previous migration created the job tables.
    op.drop_index(op.f("ix_job_matches_user_id"), table_name="job_matches", if_exists=True)
    op.drop_index(op.f("ix_job_matches_resume_id"), table_name="job_matches", if_exists=True)
    op.drop_index(op.f("ix_job_matches_job_id"), table_name="job_matches", if_exists=True)
    op.drop_index(op.f("ix_job_analyses_user_id"), table_name="job_analyses", if_exists=True)
    op.drop_index(op.f("ix_job_analyses_job_id"), table_name="job_analyses", if_exists=True)
    op.drop_index(op.f("ix_job_postings_user_id"), table_name="job_postings", if_exists=True)
    op.drop_index(op.f("ix_job_postings_user_created"), table_name="job_postings", if_exists=True)

    # Drop tables
    op.drop_table("job_matches", if_exists=True)
    op.drop_table("job_analyses", if_exists=True)
    op.drop_table("job_postings", if_exists=True)

    # Drop enum types
    op.execute("DROP TYPE IF EXISTS jobs_work_arrangement")


def downgrade() -> None:
    """Recreate jobs tables."""
    # Recreate enum type
    op.execute("CREATE TYPE jobs_work_arrangement AS ENUM ('remote', 'hybrid', 'onsite', 'unknown')")

    op.create_table(
        "job_postings",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("company", sa.String(length=255), server_default="", nullable=False),
        sa.Column("location", sa.String(length=255), server_default="", nullable=False),
        sa.Column(
            "work_arrangement",
            postgresql.ENUM("remote", "hybrid", "onsite", "unknown", name="jobs_work_arrangement", create_constraint=True),
            server_default="unknown",
            nullable=False,
        ),
        sa.Column("employment_type", sa.String(length=64), server_default="", nullable=False),
        sa.Column("seniority", sa.String(length=64), server_default="", nullable=False),
        sa.Column("source_url", sa.String(length=2048), nullable=True),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("raw_notes", sa.Text(), server_default="", nullable=False),
        sa.Column("is_archived", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_job_postings_user_created"), "job_postings", ["user_id", "created_at"], unique=False)
    op.create_index(op.f("ix_job_postings_user_id"), "job_postings", ["user_id"], unique=False)

    op.create_table(
        "job_analyses",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("job_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("required_skills", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("preferred_skills", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("keywords", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("responsibilities", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("qualifications", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("min_years_experience", sa.Float(), nullable=True),
        sa.Column("education_requirement", sa.String(length=255), server_default="", nullable=False),
        sa.Column("seniority", sa.String(length=64), server_default="", nullable=False),
        sa.Column("work_arrangement", sa.String(length=32), server_default="unknown", nullable=False),
        sa.Column("employment_type", sa.String(length=64), server_default="", nullable=False),
        sa.Column("summary", sa.Text(), server_default="", nullable=False),
        sa.Column("extraction_method", sa.String(length=32), server_default="deterministic", nullable=False),
        sa.Column("llm_provider", sa.String(length=64), nullable=True),
        sa.Column("warnings", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("analysis_hash", sa.String(length=64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["job_id"], ["job_postings.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("job_id"),
    )
    op.create_index(op.f("ix_job_analyses_job_id"), "job_analyses", ["job_id"], unique=False)
    op.create_index(op.f("ix_job_analyses_user_id"), "job_analyses", ["user_id"], unique=False)

    op.create_table(
        "job_matches",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("job_id", sa.Uuid(), nullable=False),
        sa.Column("resume_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("score", sa.Float(), nullable=False),
        sa.Column("skill_score", sa.Float(), nullable=False),
        sa.Column("keyword_score", sa.Float(), nullable=False),
        sa.Column("experience_score", sa.Float(), nullable=False),
        sa.Column("section_score", sa.Float(), nullable=False),
        sa.Column("matched_required_skills", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("missing_required_skills", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("matched_preferred_skills", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("missing_preferred_skills", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("matched_keywords", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("missing_keywords", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("evidence", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("recommendations", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("score_breakdown", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("resume_snapshot_hash", sa.String(length=64), nullable=False),
        sa.Column("job_analysis_hash", sa.String(length=64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["job_id"], ["job_postings.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["resume_id"], ["resumes.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("job_id", "resume_id", name="uq_job_matches_job_resume"),
    )
    op.create_index(op.f("ix_job_matches_job_id"), "job_matches", ["job_id"], unique=False)
    op.create_index(op.f("ix_job_matches_resume_id"), "job_matches", ["resume_id"], unique=False)
    op.create_index(op.f("ix_job_matches_user_id"), "job_matches", ["user_id"], unique=False)
