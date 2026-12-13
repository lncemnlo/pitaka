"""
Rate limits for the endpoints a password guesser would hammer.

Attempts are rows in PostgreSQL, so the limit holds across restarts and several API processes.
"""

import hashlib
import math
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, Request, status
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from .models import Attempt


@dataclass(frozen=True)
class Limit:
    name: str
    attempts: int
    window: timedelta


# Per account and address together: a stranger elsewhere can't lock the owner out.
LOGIN_PER_ACCOUNT = Limit("login-account", 5, timedelta(minutes=15))
# Stops one address trying many accounts. Roomy, because mobile users can share an address.
LOGIN_PER_IP = Limit("login-ip", 50, timedelta(minutes=15))
REGISTER_PER_IP = Limit("register-ip", 10, timedelta(hours=1))


def client_ip(request: Request) -> str:
    """The caller's address. Behind a proxy, run uvicorn with --forwarded-allow-ips."""
    return request.client.host if request.client else "unknown"


def _key(limit: Limit, *who: str) -> str:
    # Hashed so the table isn't a list of everyone's emails and addresses.
    return hashlib.sha256("\n".join((limit.name, *who)).encode()).hexdigest()


def hit(session: Session, limit: Limit, *who: str) -> None:
    """Count one attempt, or raise 429 when there were too many. Commits."""
    now = datetime.now(UTC)
    key = _key(limit, *who)
    expired = select(Attempt.id).where(Attempt.expires_at <= now).with_for_update(skip_locked=True)
    session.execute(
        delete(Attempt).where(Attempt.id.in_(expired)).execution_options(synchronize_session=False)
    )
    attempt = Attempt(key=key, expires_at=now + limit.window)
    session.add(attempt)
    # Saved before counting, so requests sent at the same moment all see each other.
    session.commit()

    count, first_expiry = session.execute(
        select(func.count(), func.min(Attempt.expires_at)).where(
            Attempt.key == key, Attempt.expires_at > now
        )
    ).one()
    if count <= limit.attempts:
        return
    # A refused try doesn't count, so waiting always works even if the app keeps retrying.
    session.delete(attempt)
    session.commit()
    seconds = max(1, math.ceil((first_expiry - now).total_seconds()))
    minutes = math.ceil(seconds / 60)
    raise HTTPException(
        status.HTTP_429_TOO_MANY_REQUESTS,
        f"Too many tries. Try again in {minutes} minute{'' if minutes == 1 else 's'}.",
        headers={"Retry-After": str(seconds)},
    )


def forget(session: Session, limit: Limit, *who: str) -> None:
    """Start the count over, after a correct password. The caller commits."""
    session.execute(
        delete(Attempt)
        .where(Attempt.key == _key(limit, *who))
        .execution_options(synchronize_session=False)
    )
