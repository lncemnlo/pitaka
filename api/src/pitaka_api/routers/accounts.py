from uuid import UUID

from fastapi import APIRouter, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from .. import rate_limit, sessions
from ..auth import CurrentUser
from ..config import get_settings
from ..db import SessionDep
from ..models import User
from ..schemas import LoginRequest, RefreshRequest, RegisterRequest, TokenOut, UserOut
from ..security import (
    create_access_token,
    dummy_hash,
    hash_password,
    needs_rehash,
    verify_password,
)

router = APIRouter(tags=["accounts"])


def _tokens(user_id: UUID, refresh_token: str) -> TokenOut:
    return TokenOut(
        access_token=create_access_token(user_id),
        refresh_token=refresh_token,
        expires_in=get_settings().access_token_minutes * 60,
    )


@router.post("/auth/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, request: Request, session: SessionDep):
    rate_limit.hit(session, rate_limit.REGISTER_PER_IP, rate_limit.client_ip(request))
    user = User(email=payload.email, password_hash=hash_password(payload.password))
    session.add(user)
    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        if "users_email_unique" in str(exc.orig):
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "An account with this email already exists. Sign in instead.",
            ) from exc
        raise
    return user


@router.post("/auth/login", response_model=TokenOut)
def login(payload: LoginRequest, request: Request, session: SessionDep):
    ip = rate_limit.client_ip(request)
    rate_limit.hit(session, rate_limit.LOGIN_PER_IP, ip)
    rate_limit.hit(session, rate_limit.LOGIN_PER_ACCOUNT, payload.email, ip)
    user = session.scalar(select(User).where(User.email == payload.email))
    # Same work and same message for an unknown email and a wrong password.
    password_ok = verify_password(user.password_hash if user else dummy_hash(), payload.password)
    if user is None or not password_ok:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong email or password.")
    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(payload.password)
    rate_limit.forget(session, rate_limit.LOGIN_PER_ACCOUNT, payload.email, ip)
    refresh_token = sessions.start_login(session, user.id)
    session.commit()
    return _tokens(user.id, refresh_token)


@router.post("/auth/refresh", response_model=TokenOut)
def refresh(payload: RefreshRequest, session: SessionDep):
    """Swap a refresh token for a new pair. The old refresh token stops working."""
    rotated = sessions.rotate(session, payload.refresh_token)
    if rotated is None:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "Your sign-in has expired. Sign in again."
        )
    return _tokens(*rotated)


@router.post("/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(payload: RefreshRequest, session: SessionDep) -> None:
    """
    End this login. Other devices stay signed in. Always succeeds, so a phone can sign out even
    when its token has expired. An access token already handed out lasts at most 15 minutes more.
    """
    sessions.end_login(session, payload.refresh_token)


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser):
    return user
