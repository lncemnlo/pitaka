"""create attempts table

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-13
"""

import sqlalchemy as sa
from alembic import op

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.create_table(
        "attempts",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("key", sa.String(length=64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("attempts_key_idx", "attempts", ["key"])
    op.create_index("attempts_expires_idx", "attempts", ["expires_at"])


def downgrade() -> None:
    op.drop_table("attempts")
