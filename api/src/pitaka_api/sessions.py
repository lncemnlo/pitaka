"""Refresh tokens: start a login, rotate its token, end it."""

import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from .config import get_settings
from .models import RefreshToken


def _hash(token: str) -> str:
    # Plain SHA-256 is enough here: the token is 256 random bits, not a guessable password.
    return hashlib.sha256(token.encode()).hexdigest()


def _add_token(session: Session, user_id: UUID, login_id: UUID, now: datetime) -> str:
    token = secrets.token_urlsafe(32)
    session.add(
        RefreshToken(
            user_id=user_id,
            login_id=login_id,
            token_hash=_hash(token),
            expires_at=now + timedelta(days=get_settings().refresh_token_days),
        )
    )
    return token


def start_login(session: Session, user_id: UUID) -> str:
    """A new refresh token for a new login. The caller commits."""
    now = datetime.now(UTC)
    # Tidy up this user's expired tokens so the table doesn't grow forever.
    session.execute(
        delete(RefreshToken).where(RefreshToken.user_id == user_id, RefreshToken.expires_at <= now)
    )
    return _add_token(session, user_id, uuid4(), now)


def rotate(session: Session, token: str) -> tuple[UUID, str] | None:
    """
    Swap a refresh token for the next one. Returns the user id and new token, or None when the
    token is unknown, expired or already used. A token used twice means someone has a copy, so
    the whole login is ended: both the thief and the owner have to sign in again.
    """
    now = datetime.now(UTC)
    token_hash = _hash(token)
    # One UPDATE decides who wins, so two requests with the same token can't both succeed.
    row = session.execute(
        update(RefreshToken)
        .where(
            RefreshToken.token_hash == token_hash,
            RefreshToken.used_at.is_(None),
            RefreshToken.expires_at > now,
        )
        .values(used_at=now)
        .returning(RefreshToken.user_id, RefreshToken.login_id)
    ).one_or_none()
    if row is None:
        end_login(session, token)
        return None
    new_token = _add_token(session, row.user_id, row.login_id, now)
    session.commit()
    return row.user_id, new_token


def end_login(session: Session, token: str) -> None:
    """Delete every token of the login this token belongs to. Unknown tokens do nothing."""
    login_id = select(RefreshToken.login_id).where(RefreshToken.token_hash == _hash(token))
    session.execute(
        delete(RefreshToken)
        .where(RefreshToken.login_id == login_id.scalar_subquery())
        .execution_options(synchronize_session=False)
    )
    session.commit()
