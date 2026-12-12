from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from pitaka_api import sessions
from pitaka_api.models import RefreshToken

ACCOUNT = {"email": "ana@example.com", "password": "correct horse battery"}


@pytest.fixture
def login(client):
    client.post("/auth/register", json=ACCOUNT)
    return lambda: client.post("/auth/login", json=ACCOUNT).json()["refresh_token"]


def refresh(client, token):
    return client.post("/auth/refresh", json={"refresh_token": token})


def test_refresh_returns_a_new_working_pair(client, login):
    first = login()
    response = refresh(client, first)
    assert response.status_code == 200
    pair = response.json()
    assert pair["refresh_token"] != first

    me = client.get("/me", headers={"Authorization": f"Bearer {pair['access_token']}"})
    assert me.json()["email"] == ACCOUNT["email"]
    assert refresh(client, pair["refresh_token"]).status_code == 200


def test_using_a_token_twice_ends_that_login(client, login):
    stolen = login()
    newest = refresh(client, stolen).json()["refresh_token"]
    other_device = login()

    again = refresh(client, stolen)

    assert again.status_code == 401
    assert again.json() == {"message": "Your sign-in has expired. Sign in again."}
    assert refresh(client, newest).status_code == 401  # the copy's successor is dead too
    assert refresh(client, other_device).status_code == 200


def test_logout_ends_this_login_only(client, login):
    phone, tablet = login(), login()

    response = client.post("/auth/logout", json={"refresh_token": phone})

    assert response.status_code == 204
    assert refresh(client, phone).status_code == 401
    assert refresh(client, tablet).status_code == 200


def test_logout_with_an_unknown_token_is_fine(client):
    assert client.post("/auth/logout", json={"refresh_token": "nope"}).status_code == 204


def test_expired_and_unknown_tokens_are_refused(client, login, session):
    token = login()
    session.execute(update(RefreshToken).values(expires_at=datetime.now(UTC) - timedelta(days=1)))
    session.commit()
    assert refresh(client, token).status_code == 401
    assert refresh(client, "nope").status_code == 401


def test_signing_in_clears_old_expired_tokens(client, login, session):
    login()
    session.execute(update(RefreshToken).values(expires_at=datetime.now(UTC) - timedelta(days=1)))
    session.commit()
    login()
    assert session.scalar(select(func.count()).select_from(RefreshToken)) == 1


def test_only_a_hash_of_the_token_is_stored(client, login, session):
    token = login()
    assert session.scalar(select(RefreshToken.token_hash)) != token


def test_two_requests_at_once_cannot_both_use_a_token(client, login, engine):
    token = login()

    def rotate(_):
        with Session(engine) as own_session:
            return sessions.rotate(own_session, token)

    with ThreadPoolExecutor(8) as pool:
        results = list(pool.map(rotate, range(8)))

    assert sum(result is not None for result in results) == 1
