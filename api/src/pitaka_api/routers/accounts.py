from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from ..auth import CurrentUser
from ..config import get_settings
from ..db import SessionDep
from ..models import User
from ..schemas import LoginRequest, RegisterRequest, TokenOut, UserOut
from ..security import (
    create_access_token,
    dummy_hash,
    hash_password,
    needs_rehash,
    verify_password,
)

router = APIRouter(tags=["accounts"])


@router.post("/auth/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, session: SessionDep):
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
def login(payload: LoginRequest, session: SessionDep):
    user = session.scalar(select(User).where(User.email == payload.email))
    # Same work and same message for an unknown email and a wrong password.
    password_ok = verify_password(user.password_hash if user else dummy_hash(), payload.password)
    if user is None or not password_ok:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong email or password.")
    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(payload.password)
        session.commit()
    return TokenOut(
        access_token=create_access_token(user.id),
        expires_in=get_settings().access_token_minutes * 60,
    )


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser):
    return user
