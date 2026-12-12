from datetime import UTC, datetime, timedelta
from uuid import uuid4

import jwt
import pytest
from sqlalchemy import select

from pitaka_api.models import User
from pitaka_api.security import create_access_token

EMAIL = "ana@example.com"
PASSWORD = "correct horse battery"


def register(client, email=EMAIL, password=PASSWORD):
    return client.post("/auth/register", json={"email": email, "password": password})


def login(client, email=EMAIL, password=PASSWORD):
    return client.post("/auth/login", json={"email": email, "password": password})


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def test_register_login_and_read_the_account(client):
    created = register(client, email="  Ana@Example.com ")
    assert created.status_code == 201
    assert created.json()["email"] == EMAIL
    assert set(created.json()) == {"id", "email", "created_at"}

    token = login(client, email="ANA@example.com")
    assert token.status_code == 200
    assert token.json()["token_type"] == "bearer"
    assert token.json()["expires_in"] == 900

    me = client.get("/me", headers=bearer(token.json()["access_token"]))
    assert me.status_code == 200
    assert me.json() == created.json()


def test_the_password_is_stored_as_an_argon2_hash(client, session):
    register(client)
    stored = session.scalar(select(User)).password_hash
    assert stored.startswith("$argon2id$")
    assert PASSWORD not in stored


def test_one_account_per_email_ignoring_case(client):
    register(client)
    response = register(client, email="ANA@EXAMPLE.COM")
    assert response.status_code == 409
    assert response.json()["message"] == (
        "An account with this email already exists. Sign in instead."
    )


@pytest.mark.parametrize("email", ["", "ana", "ana@example", "a b@example.com", "a@b.c\x00d"])
def test_register_checks_the_email(client, email):
    response = register(client, email=email)
    assert response.status_code == 422
    assert response.json()["errors"] == {"email": "Enter an email address, like ana@example.com."}


@pytest.mark.parametrize(
    ("password", "message"),
    [
        ("ninechars", "Use at least 10 characters for your password."),
        ("x" * 129, "Keep your password to 128 characters."),
    ],
)
def test_register_checks_the_password_length(client, password, message):
    response = register(client, password=password)
    assert response.status_code == 422
    assert response.json()["errors"] == {"password": message}
    assert password not in response.text


def test_wrong_password_and_unknown_email_look_the_same(client):
    register(client)
    wrong_password = login(client, password="not the password")
    unknown_email = login(client, email="someone@example.com")
    assert wrong_password.status_code == unknown_email.status_code == 401
    assert wrong_password.json() == unknown_email.json() == {"message": "Wrong email or password."}


def signed(claims, key="test-only-secret-that-is-long-enough-for-hs256"):
    return jwt.encode(claims, key, algorithm="HS256")


def test_me_refuses_missing_altered_and_expired_tokens(client):
    user_id = register(client).json()["id"]
    now = datetime.now(UTC)
    good = {"sub": user_id, "iss": "pitaka-api", "iat": now, "exp": now + timedelta(minutes=5)}
    assert client.get("/me", headers=bearer(signed(good))).status_code == 200

    refused = {
        "missing": {},
        "not a token": bearer("nope"),
        "other key": bearer(signed(good, key="another-secret-that-is-also-long-enough")),
        "unsigned": bearer(jwt.encode(good, None, algorithm="none")),
        "other issuer": bearer(signed(good | {"iss": "someone-else"})),
        "never expires": bearer(signed({k: v for k, v in good.items() if k != "exp"})),
        "expired": bearer(create_access_token(user_id, now=now - timedelta(minutes=16))),
        "bad user id": bearer(signed(good | {"sub": "1"})),
        "deleted user": bearer(create_access_token(uuid4())),
    }
    for case, headers in refused.items():
        response = client.get("/me", headers=headers)
        assert response.status_code == 401, case
        assert response.json() == {"message": "Sign in to continue."}, case
        assert response.headers["WWW-Authenticate"] == "Bearer", case


def test_each_token_only_reads_its_own_account(client):
    register(client)
    register(client, email="ben@example.com")
    token = login(client, email="ben@example.com").json()["access_token"]
    assert client.get("/me", headers=bearer(token)).json()["email"] == "ben@example.com"
