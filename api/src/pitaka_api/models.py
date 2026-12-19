from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    # Stored in lower case, so "Ana@x.ph" and "ana@x.ph" are the same account.
    email: Mapped[str] = mapped_column(String(254))
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    # Goes up by one for every record this account saves: the newest `rev` in its sync tables.
    sync_rev: Mapped[int] = mapped_column(BigInteger, server_default="0")

    __table_args__ = (
        CheckConstraint("email = lower(email)", name="users_email_lowercase"),
        UniqueConstraint("email", name="users_email_unique"),
    )


class RefreshToken(Base):
    """
    One refresh token. Each works once: using it marks it used and adds the next one with the
    same `login_id`. Signing out deletes every token of that login.
    """

    __tablename__ = "refresh_tokens"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    login_id: Mapped[UUID] = mapped_column(Uuid)
    # SHA-256 of the token, so a leaked database can't be used to sign in.
    token_hash: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    __table_args__ = (
        UniqueConstraint("token_hash", name="refresh_tokens_hash_unique"),
        Index("refresh_tokens_user_idx", "user_id"),
        Index("refresh_tokens_login_idx", "login_id"),
    )


class Attempt(Base):
    """One recent try at a rate-limited endpoint. Removed once it no longer counts."""

    __tablename__ = "attempts"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    # SHA-256 of the limit's name and who it's about (email, address).
    key: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    __table_args__ = (
        Index("attempts_key_idx", "key"),
        Index("attempts_expires_idx", "expires_at"),
    )


# --- Sync -----------------------------------------------------------------------------------
# The phone's tables (mobile/src/db/schema.ts) plus who they belong to and a revision. Dates are
# epoch milliseconds and money is centavos, as on the phone, so nothing is converted on the way.

MAX_CENTAVOS = 1_000_000_000


class Synced:
    """
    Columns every synced table has. The key includes the account, so a record id another account
    already uses is simply a different row: it can't be read, overwritten or even noticed.
    """

    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True)
    rev: Mapped[int] = mapped_column(BigInteger)
    created_at: Mapped[int] = mapped_column(BigInteger)
    updated_at: Mapped[int] = mapped_column(BigInteger)
    deleted_at: Mapped[int | None] = mapped_column(BigInteger)


def _belongs_to(table: str, column: str, name: str) -> ForeignKeyConstraint:
    """
    A link to a record of the same account. Checked at commit, so a push can list records in any
    order.
    """
    return ForeignKeyConstraint(
        ["user_id", column],
        [f"{table}.user_id", f"{table}.id"],
        name=name,
        deferrable=True,
        initially="DEFERRED",
    )


class Wallet(Synced, Base):
    __tablename__ = "wallets"

    name: Mapped[str] = mapped_column(Text)
    type: Mapped[str] = mapped_column(Text)
    color: Mapped[str] = mapped_column(Text)
    icon: Mapped[str] = mapped_column(Text)
    opening_balance_centavos: Mapped[int] = mapped_column(BigInteger)
    archived: Mapped[bool]
    sort_order: Mapped[int]
    credit_limit_centavos: Mapped[int | None] = mapped_column(BigInteger)
    preset_id: Mapped[str | None] = mapped_column(Text)
    card_network: Mapped[str | None] = mapped_column(Text)
    last4: Mapped[str | None] = mapped_column(Text)

    __table_args__ = (
        CheckConstraint("length(trim(name)) between 1 and 40", name="wallets_name_length"),
        CheckConstraint(
            "type in ('cash', 'ewallet', 'bank', 'other', 'credit')", name="wallets_type"
        ),
        CheckConstraint(
            f"(type = 'credit' and opening_balance_centavos between -{MAX_CENTAVOS} and 0)"
            f" or (type <> 'credit' and opening_balance_centavos between 0 and {MAX_CENTAVOS})",
            name="wallets_opening_balance",
        ),
        CheckConstraint(
            "credit_limit_centavos is null"
            f" or (type = 'credit' and credit_limit_centavos between 1 and {MAX_CENTAVOS})",
            name="wallets_credit_limit",
        ),
        CheckConstraint(
            "card_network is null or (card_network in ('visa', 'mastercard', 'jcb', 'amex')"
            " and type in ('bank', 'credit'))",
            name="wallets_card_network",
        ),
        CheckConstraint(
            "last4 is null or (last4 ~ '^[0-9]{4}$' and type in ('bank', 'credit'))",
            name="wallets_last4",
        ),
        Index("wallets_rev_idx", "user_id", "rev"),
    )


class Category(Synced, Base):
    """
    Two phones can each make a "Food" while offline. The server stores both and the phone merges
    them when it pulls, so a clash of names never blocks a sync.
    """

    __tablename__ = "categories"

    name: Mapped[str] = mapped_column(Text)
    kind: Mapped[str] = mapped_column(Text)
    icon: Mapped[str] = mapped_column(Text)
    is_default: Mapped[bool]
    archived: Mapped[bool]
    sort_order: Mapped[int]

    __table_args__ = (
        CheckConstraint("length(trim(name)) between 1 and 30", name="categories_name_length"),
        CheckConstraint("kind in ('expense', 'income')", name="categories_kind"),
        Index("categories_rev_idx", "user_id", "rev"),
    )


class Transaction(Synced, Base):
    __tablename__ = "transactions"

    type: Mapped[str] = mapped_column(Text)
    amount_centavos: Mapped[int] = mapped_column(BigInteger)
    wallet_id: Mapped[UUID] = mapped_column(Uuid)
    to_wallet_id: Mapped[UUID | None] = mapped_column(Uuid)
    category_id: Mapped[UUID | None] = mapped_column(Uuid)
    note: Mapped[str | None] = mapped_column(Text)
    occurred_at: Mapped[int] = mapped_column(BigInteger)
    source: Mapped[str] = mapped_column(Text)
    # Not a foreign key, same as on the phone: the expense outlives the bill it paid.
    bill_id: Mapped[UUID | None] = mapped_column(Uuid)

    __table_args__ = (
        CheckConstraint(
            f"amount_centavos between 1 and {MAX_CENTAVOS}", name="transactions_amount"
        ),
        CheckConstraint(
            "(type in ('expense', 'income') and category_id is not null and to_wallet_id is null)"
            " or (type = 'transfer' and category_id is null and to_wallet_id is not null"
            " and to_wallet_id <> wallet_id)",
            name="transactions_shape",
        ),
        CheckConstraint("length(note) <= 200", name="transactions_note_length"),
        CheckConstraint("source in ('manual', 'bill', 'receipt_scan')", name="transactions_source"),
        _belongs_to("wallets", "wallet_id", "transactions_wallet_fk"),
        _belongs_to("wallets", "to_wallet_id", "transactions_to_wallet_fk"),
        _belongs_to("categories", "category_id", "transactions_category_fk"),
        Index("transactions_rev_idx", "user_id", "rev"),
    )


class Budget(Synced, Base):
    __tablename__ = "budgets"

    category_id: Mapped[UUID] = mapped_column(Uuid)
    amount_centavos: Mapped[int] = mapped_column(BigInteger)

    __table_args__ = (
        CheckConstraint(f"amount_centavos between 1 and {MAX_CENTAVOS}", name="budgets_amount"),
        _belongs_to("categories", "category_id", "budgets_category_fk"),
        Index("budgets_rev_idx", "user_id", "rev"),
    )


class Bill(Synced, Base):
    __tablename__ = "bills"

    name: Mapped[str] = mapped_column(Text)
    amount_centavos: Mapped[int] = mapped_column(BigInteger)
    wallet_id: Mapped[UUID] = mapped_column(Uuid)
    category_id: Mapped[UUID] = mapped_column(Uuid)
    due_day: Mapped[int]
    remind_days_before: Mapped[int]
    last_paid_month: Mapped[str | None] = mapped_column(Text)
    active: Mapped[bool]

    __table_args__ = (
        CheckConstraint(f"amount_centavos between 1 and {MAX_CENTAVOS}", name="bills_amount"),
        CheckConstraint("due_day between 1 and 31", name="bills_due_day"),
        CheckConstraint("remind_days_before between 0 and 7", name="bills_remind_days"),
        CheckConstraint("length(name) between 1 and 60", name="bills_name_length"),
        CheckConstraint(
            "last_paid_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'", name="bills_last_paid_month"
        ),
        _belongs_to("wallets", "wallet_id", "bills_wallet_fk"),
        _belongs_to("categories", "category_id", "bills_category_fk"),
        Index("bills_rev_idx", "user_id", "rev"),
    )
