from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from pitaka_api import rate_limit
from pitaka_api.main import app
from pitaka_api.models import Attempt

ACCOUNT = {"email": "ana@example.com", "password": "correct horse battery"}
WRONG = ACCOUNT | {"password": "not the password"}


@pytest.fixture
def account(client):
    client.post("/auth/register", json=ACCOUNT)


def login(client, body):
    return client.post("/auth/login", json=body)


def pass_time(session, **how_long):
    session.execute(update(Attempt).values(expires_at=Attempt.expires_at - timedelta(**how_long)))
    session.commit()


def test_five_wrong_passwords_then_wait(client, account, session):
    assert [login(client, WRONG).status_code for _ in range(5)] == [401] * 5

    # Even the right password waits, or a guesser would learn when they found it.
    refused = login(client, ACCOUNT)
    assert refused.status_code == 429
    assert refused.json() == {"message": "Too many tries. Try again in 15 minutes."}
    assert 0 < int(refused.headers["Retry-After"]) <= 900

    pass_time(session, minutes=15)
    assert login(client, ACCOUNT).status_code == 200


def test_retrying_while_refused_does_not_extend_the_wait(client, account, session):
    for _ in range(5):
        login(client, WRONG)
    pass_time(session, minutes=14)
    assert login(client, WRONG).json()["message"] == "Too many tries. Try again in 1 minute."
    pass_time(session, minutes=1)
    assert login(client, ACCOUNT).status_code == 200


def test_a_correct_password_starts_the_count_over(client, account):
    for _ in range(3):
        for _ in range(4):
            assert login(client, WRONG).status_code == 401
        assert login(client, ACCOUNT).status_code == 200


def test_unknown_emails_are_limited_the_same_way(client):
    codes = [login(client, WRONG).status_code for _ in range(6)]
    assert codes == [401] * 5 + [429]


def test_changing_the_case_of_the_email_does_not_help(client, account):
    for _ in range(5):
        login(client, WRONG)
    assert login(client, WRONG | {"email": "ANA@Example.com"}).status_code == 429


def test_a_guesser_elsewhere_cannot_lock_the_owner_out(client, account):
    with TestClient(app, client=("203.0.113.9", 50000)) as guesser:
        for _ in range(6):
            last = login(guesser, WRONG)
    assert last.status_code == 429
    assert login(client, ACCOUNT).status_code == 200


def test_one_address_cannot_try_many_accounts(client, account):
    for n in range(50):
        assert login(client, WRONG | {"email": f"user{n}@example.com"}).status_code == 401
    assert login(client, ACCOUNT).status_code == 429


def test_registering_is_limited_per_address(client, session):
    def register(n):
        body = ACCOUNT | {"email": f"user{n}@example.com"}
        return client.post("/auth/register", json=body)

    assert [register(n).status_code for n in range(10)] == [201] * 10
    refused = register(10)
    assert refused.status_code == 429
    assert refused.json()["message"] == "Too many tries. Try again in 60 minutes."


def test_requests_at_the_same_moment_cannot_slip_past(session, engine):
    def attempt(_):
        with Session(engine) as own_session:
            try:
                rate_limit.hit(own_session, rate_limit.LOGIN_PER_ACCOUNT, "ana@example.com")
            except HTTPException:
                return False
            return True

    with ThreadPoolExecutor(12) as pool:
        allowed = sum(pool.map(attempt, range(12)))

    assert allowed <= rate_limit.LOGIN_PER_ACCOUNT.attempts


def test_no_emails_are_stored_and_old_attempts_are_removed(client, session):
    login(client, WRONG)
    assert all(len(key) == 64 for key in session.scalars(select(Attempt.key)))
    pass_time(session, minutes=15)
    login(client, WRONG)
    # One for the address and one for the account, both new.
    assert session.scalar(select(func.count()).select_from(Attempt)) == 2
