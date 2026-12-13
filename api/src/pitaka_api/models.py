from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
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
