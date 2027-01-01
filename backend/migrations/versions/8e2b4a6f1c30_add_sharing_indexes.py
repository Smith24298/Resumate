"""add missing sharing indexes

Revision ID: 8e2b4a6f1c30_add_sharing_indexes
Revises: 7f3a1c9e2d40
Create Date: 2027-01-01 13:30:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "8e2b4a6f1c30"
down_revision: Union[str, Sequence[str], None] = "7f3a1c9e2d40"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add the single-column indexes the sharing models declare but the
    original sharing migration did not create."""

    op.create_index(
        op.f("ix_share_links_created_by_id"),
        "share_links",
        ["created_by_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_share_links_resume_id"),
        "share_links",
        ["resume_id"],
        unique=False,
    )

    op.create_index(
        op.f("ix_share_comments_share_id"),
        "share_comments",
        ["share_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_share_comments_resume_id"),
        "share_comments",
        ["resume_id"],
        unique=False,
    )

    op.create_index(
        op.f("ix_share_suggested_changes_share_id"),
        "share_suggested_changes",
        ["share_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_share_suggested_changes_resume_id"),
        "share_suggested_changes",
        ["resume_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_share_suggested_changes_resume_id"), table_name="share_suggested_changes")
    op.drop_index(op.f("ix_share_suggested_changes_share_id"), table_name="share_suggested_changes")
    op.drop_index(op.f("ix_share_comments_resume_id"), table_name="share_comments")
    op.drop_index(op.f("ix_share_comments_share_id"), table_name="share_comments")
    op.drop_index(op.f("ix_share_links_resume_id"), table_name="share_links")
    op.drop_index(op.f("ix_share_links_created_by_id"), table_name="share_links")
