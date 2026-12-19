"""create sync tables

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-19
"""

import sqlalchemy as sa
from alembic import op

revision: str = "0004"
down_revision: str | None = "0003"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.create_table(
        "categories",
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("icon", sa.Text(), nullable=False),
        sa.Column("is_default", sa.Boolean(), nullable=False),
        sa.Column("archived", sa.Boolean(), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("rev", sa.BigInteger(), nullable=False),
        sa.Column("created_at", sa.BigInteger(), nullable=False),
        sa.Column("updated_at", sa.BigInteger(), nullable=False),
        sa.Column("deleted_at", sa.BigInteger(), nullable=True),
        sa.CheckConstraint("kind in ('expense', 'income')", name="categories_kind"),
        sa.CheckConstraint("length(trim(name)) between 1 and 30", name="categories_name_length"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "id"),
    )
    op.create_index("categories_rev_idx", "categories", ["user_id", "rev"], unique=False)
    op.create_table(
        "wallets",
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("type", sa.Text(), nullable=False),
        sa.Column("color", sa.Text(), nullable=False),
        sa.Column("icon", sa.Text(), nullable=False),
        sa.Column("opening_balance_centavos", sa.BigInteger(), nullable=False),
        sa.Column("archived", sa.Boolean(), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.Column("credit_limit_centavos", sa.BigInteger(), nullable=True),
        sa.Column("preset_id", sa.Text(), nullable=True),
        sa.Column("card_network", sa.Text(), nullable=True),
        sa.Column("last4", sa.Text(), nullable=True),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("rev", sa.BigInteger(), nullable=False),
        sa.Column("created_at", sa.BigInteger(), nullable=False),
        sa.Column("updated_at", sa.BigInteger(), nullable=False),
        sa.Column("deleted_at", sa.BigInteger(), nullable=True),
        sa.CheckConstraint(
            "(type = 'credit' and opening_balance_centavos between -1000000000 and 0)"
            " or (type <> 'credit' and opening_balance_centavos between 0 and 1000000000)",
            name="wallets_opening_balance",
        ),
        sa.CheckConstraint(
            "card_network is null or (card_network in ('visa', 'mastercard', 'jcb', 'amex')"
            " and type in ('bank', 'credit'))",
            name="wallets_card_network",
        ),
        sa.CheckConstraint(
            "credit_limit_centavos is null"
            " or (type = 'credit' and credit_limit_centavos between 1 and 1000000000)",
            name="wallets_credit_limit",
        ),
        sa.CheckConstraint(
            "last4 is null or (last4 ~ '^[0-9]{4}$' and type in ('bank', 'credit'))",
            name="wallets_last4",
        ),
        sa.CheckConstraint(
            "type in ('cash', 'ewallet', 'bank', 'other', 'credit')", name="wallets_type"
        ),
        sa.CheckConstraint("length(trim(name)) between 1 and 40", name="wallets_name_length"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "id"),
    )
    op.create_index("wallets_rev_idx", "wallets", ["user_id", "rev"], unique=False)
    op.create_table(
        "bills",
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("amount_centavos", sa.BigInteger(), nullable=False),
        sa.Column("wallet_id", sa.Uuid(), nullable=False),
        sa.Column("category_id", sa.Uuid(), nullable=False),
        sa.Column("due_day", sa.Integer(), nullable=False),
        sa.Column("remind_days_before", sa.Integer(), nullable=False),
        sa.Column("last_paid_month", sa.Text(), nullable=True),
        sa.Column("active", sa.Boolean(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("rev", sa.BigInteger(), nullable=False),
        sa.Column("created_at", sa.BigInteger(), nullable=False),
        sa.Column("updated_at", sa.BigInteger(), nullable=False),
        sa.Column("deleted_at", sa.BigInteger(), nullable=True),
        sa.CheckConstraint(
            "last_paid_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'", name="bills_last_paid_month"
        ),
        sa.CheckConstraint("amount_centavos between 1 and 1000000000", name="bills_amount"),
        sa.CheckConstraint("due_day between 1 and 31", name="bills_due_day"),
        sa.CheckConstraint("length(name) between 1 and 60", name="bills_name_length"),
        sa.CheckConstraint("remind_days_before between 0 and 7", name="bills_remind_days"),
        sa.ForeignKeyConstraint(
            ["user_id", "category_id"],
            ["categories.user_id", "categories.id"],
            name="bills_category_fk",
            initially="DEFERRED",
            deferrable=True,
        ),
        sa.ForeignKeyConstraint(
            ["user_id", "wallet_id"],
            ["wallets.user_id", "wallets.id"],
            name="bills_wallet_fk",
            initially="DEFERRED",
            deferrable=True,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "id"),
    )
    op.create_index("bills_rev_idx", "bills", ["user_id", "rev"], unique=False)
    op.create_table(
        "budgets",
        sa.Column("category_id", sa.Uuid(), nullable=False),
        sa.Column("amount_centavos", sa.BigInteger(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("rev", sa.BigInteger(), nullable=False),
        sa.Column("created_at", sa.BigInteger(), nullable=False),
        sa.Column("updated_at", sa.BigInteger(), nullable=False),
        sa.Column("deleted_at", sa.BigInteger(), nullable=True),
        sa.CheckConstraint("amount_centavos between 1 and 1000000000", name="budgets_amount"),
        sa.ForeignKeyConstraint(
            ["user_id", "category_id"],
            ["categories.user_id", "categories.id"],
            name="budgets_category_fk",
            initially="DEFERRED",
            deferrable=True,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "id"),
    )
    op.create_index("budgets_rev_idx", "budgets", ["user_id", "rev"], unique=False)
    op.create_table(
        "transactions",
        sa.Column("type", sa.Text(), nullable=False),
        sa.Column("amount_centavos", sa.BigInteger(), nullable=False),
        sa.Column("wallet_id", sa.Uuid(), nullable=False),
        sa.Column("to_wallet_id", sa.Uuid(), nullable=True),
        sa.Column("category_id", sa.Uuid(), nullable=True),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("occurred_at", sa.BigInteger(), nullable=False),
        sa.Column("source", sa.Text(), nullable=False),
        sa.Column("bill_id", sa.Uuid(), nullable=True),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("rev", sa.BigInteger(), nullable=False),
        sa.Column("created_at", sa.BigInteger(), nullable=False),
        sa.Column("updated_at", sa.BigInteger(), nullable=False),
        sa.Column("deleted_at", sa.BigInteger(), nullable=True),
        sa.CheckConstraint(
            "(type in ('expense', 'income') and category_id is not null and to_wallet_id is null)"
            " or (type = 'transfer' and category_id is null"
            " and to_wallet_id is not null and to_wallet_id <> wallet_id)",
            name="transactions_shape",
        ),
        sa.CheckConstraint(
            "source in ('manual', 'bill', 'receipt_scan')", name="transactions_source"
        ),
        sa.CheckConstraint("amount_centavos between 1 and 1000000000", name="transactions_amount"),
        sa.CheckConstraint("length(note) <= 200", name="transactions_note_length"),
        sa.ForeignKeyConstraint(
            ["user_id", "category_id"],
            ["categories.user_id", "categories.id"],
            name="transactions_category_fk",
            initially="DEFERRED",
            deferrable=True,
        ),
        sa.ForeignKeyConstraint(
            ["user_id", "to_wallet_id"],
            ["wallets.user_id", "wallets.id"],
            name="transactions_to_wallet_fk",
            initially="DEFERRED",
            deferrable=True,
        ),
        sa.ForeignKeyConstraint(
            ["user_id", "wallet_id"],
            ["wallets.user_id", "wallets.id"],
            name="transactions_wallet_fk",
            initially="DEFERRED",
            deferrable=True,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "id"),
    )
    op.create_index("transactions_rev_idx", "transactions", ["user_id", "rev"], unique=False)
    op.add_column(
        "users", sa.Column("sync_rev", sa.BigInteger(), server_default="0", nullable=False)
    )


def downgrade() -> None:
    op.drop_column("users", "sync_rev")
    op.drop_index("transactions_rev_idx", table_name="transactions")
    op.drop_table("transactions")
    op.drop_index("budgets_rev_idx", table_name="budgets")
    op.drop_table("budgets")
    op.drop_index("bills_rev_idx", table_name="bills")
    op.drop_table("bills")
    op.drop_index("wallets_rev_idx", table_name="wallets")
    op.drop_table("wallets")
    op.drop_index("categories_rev_idx", table_name="categories")
    op.drop_table("categories")
