import re
from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict

# Catches typos, not every invalid address; only a confirmation email could do that.
EMAIL = re.compile(r"[^@\s\x00-\x1f]+@[^@\s\x00-\x1f]+\.[^@\s.\x00-\x1f]+")


def _clean_email(value: object) -> object:
    return value.strip().lower() if isinstance(value, str) else value


def _check_email(value: str) -> str:
    if len(value) > 254 or not EMAIL.fullmatch(value):
        raise ValueError("Enter an email address, like ana@example.com.")
    return value


def _check_new_password(value: str) -> str:
    if len(value) < 10:
        raise ValueError("Use at least 10 characters for your password.")
    if len(value) > 128:
        raise ValueError("Keep your password to 128 characters.")
    return value


Email = Annotated[str, BeforeValidator(_clean_email), AfterValidator(_check_email)]
NewPassword = Annotated[str, AfterValidator(_check_new_password)]


class RegisterRequest(BaseModel):
    email: Email
    password: NewPassword


class LoginRequest(BaseModel):
    email: Email
    password: str


class DeleteAccountRequest(BaseModel):
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    created_at: datetime


class RefreshRequest(BaseModel):
    refresh_token: str


class TokenOut(BaseModel):
    access_token: str
    # Works once: each refresh returns the next one.
    refresh_token: str
    token_type: str = "bearer"
    # Seconds until the access token expires.
    expires_in: int
