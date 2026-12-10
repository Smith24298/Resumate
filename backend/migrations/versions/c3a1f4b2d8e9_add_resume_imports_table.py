"""add resume imports table

Revision ID: c3a1f4b2d8e9
Revises: 4f7c2a9d81b6
Create Date: 2026-12-09 14:10:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "c3a1f4b2d8e9"
down_revision: str | Sequence[str] | None = "4f7c2a9d81b6"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


resume_import_status = sa.Enum(
    "review_pending",
    "confirmed",
    "cancelled",
    "failed",
    name="resume_import_status",
    native_enum=False,
    create_constraint=True,
    length=32,
)


def upgrade() -> None:
    """Create resume_imports for review-first parser imports.

    Impact:
    - Additive only: creates a new `resume_imports` table and its indexes/FKs.
    - No existing tables or data are modified or removed.
    - Stores parser metadata, raw parser JSON, and extraction-review JSON
      (JSONB on PostgreSQL; JSON elsewhere). Original uploaded files are NOT
      stored.
    - Safe to run online; no backfill required.
    """

    op.create_table(
        "resume_imports",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("filename", sa.String(length=255), nullable=False),
        sa.Column(
            "parser",
            sa.String(length=50),
            nullable=False,
            server_default=sa.text("'affinda'"),
        ),
        sa.Column("parser_version", sa.String(length=100), nullable=True),
        sa.Column(
            "status",
            resume_import_status,
            nullable=False,
            server_default=sa.text("'review_pending'"),
        ),
        sa.Column(
            "raw_parser_response",
            postgresql.JSONB(astext_type=sa.Text()).with_variant(sa.JSON(), "sqlite"),
            nullable=False,
            server_default=sa.text("'{}'"),
        ),
        sa.Column(
            "extraction_review",
            postgresql.JSONB(astext_type=sa.Text()).with_variant(sa.JSON(), "sqlite"),
            nullable=False,
            server_default=sa.text("'{}'"),
        ),
        sa.Column(
            "warnings",
            postgresql.JSONB(astext_type=sa.Text()).with_variant(sa.JSON(), "sqlite"),
            nullable=False,
            server_default=sa.text("'[]'"),
        ),
        sa.Column("resume_id", sa.Uuid(), nullable=True),
        sa.Column("error_message", sa.String(length=500), nullable=True),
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
        sa.Column("confirmed_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["resume_id"], ["resumes.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_resume_imports_user_id"), "resume_imports", ["user_id"])
    op.create_index(op.f("ix_resume_imports_status"), "resume_imports", ["status"])
    op.create_index(op.f("ix_resume_imports_resume_id"), "resume_imports", ["resume_id"])


def downgrade() -> None:
    """Drop resume_imports (additive rollback for this feature only)."""

    op.drop_index(op.f("ix_resume_imports_resume_id"), table_name="resume_imports")
    op.drop_index(op.f("ix_resume_imports_status"), table_name="resume_imports")
    op.drop_index(op.f("ix_resume_imports_user_id"), table_name="resume_imports")
    op.drop_table("resume_imports")
