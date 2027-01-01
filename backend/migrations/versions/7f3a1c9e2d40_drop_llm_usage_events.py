"""drop llm usage events table

Revision ID: 7f3a1c9e2d40_drop_llm_usage_events
Revises: d8e9f0a1b2c3
Create Date: 2027-01-01 13:00:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "7f3a1c9e2d40"
down_revision: Union[str, Sequence[str], None] = "d8e9f0a1b2c3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Drop the llm_usage_events table (LLM features removed)."""

    op.drop_index(op.f("ix_llm_usage_events_feature"), table_name="llm_usage_events", if_exists=True)
    op.drop_index(op.f("ix_llm_usage_events_user_id"), table_name="llm_usage_events", if_exists=True)
    op.drop_table("llm_usage_events", if_exists=True)


def downgrade() -> None:
    """Recreate the llm_usage_events table."""

    op.create_table(
        "llm_usage_events",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("feature", sa.String(length=50), nullable=False),
        sa.Column("provider", sa.String(length=50), nullable=False),
        sa.Column("model", sa.String(length=100), nullable=True),
        sa.Column("prompt_tokens", sa.Integer(), server_default="0", nullable=False),
        sa.Column("completion_tokens", sa.Integer(), server_default="0", nullable=False),
        sa.Column("total_tokens", sa.Integer(), server_default="0", nullable=False),
        sa.Column("estimated_cost_usd", sa.Float(), server_default="0", nullable=False),
        sa.Column("latency_ms", sa.Integer(), server_default="0", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_llm_usage_events_feature"), "llm_usage_events", ["feature"], unique=False)
    op.create_index(op.f("ix_llm_usage_events_user_id"), "llm_usage_events", ["user_id"], unique=False)
