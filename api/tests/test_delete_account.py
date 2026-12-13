import pytest
from sqlalchemy import func, select

from pitaka_api.db import Base
from pitaka_api.models import RefreshToken, User

ANA = {"email": "ana@example.com", "password": "correct horse battery"}
BEN = {"email": "ben@example.com", "password": "another long password"}


def sign_up(client, account):
    client.post("/auth/register", json=account)
    return client.post("/auth/login", json=account).json()


def delete_me(client, pair, password):
    headers = {"Authorization": f"Bearer {pair['access_token']}"} if pair else {}
    return client.request("DELETE", "/me", headers=headers, json={"password": password})


@pytest.fixture
def ana(client):
    return sign_up(client, ANA)


def test_deleting_removes_the_account_and_signs_out_every_device(client, ana, session):
    tablet = client.post("/auth/login", json=ANA).json()

    assert delete_me(client, ana, ANA["password"]).status_code == 204

    for pair in (ana, tablet):
        headers = {"Authorization": f"Bearer {pair['access_token']}"}
        assert client.get("/me", headers=headers).status_code == 401
        body = {"refresh_token": pair["refresh_token"]}
        assert client.post("/auth/refresh", json=body).status_code == 401
    assert client.post("/auth/login", json=ANA).status_code == 401
    assert session.scalar(select(func.count()).select_from(User)) == 0
    assert session.scalar(select(func.count()).select_from(RefreshToken)) == 0


def test_other_accounts_are_left_alone(client, ana):
    ben = sign_up(client, BEN)
    delete_me(client, ana, ANA["password"])
    headers = {"Authorization": f"Bearer {ben['access_token']}"}
    assert client.get("/me", headers=headers).json()["email"] == BEN["email"]
    assert client.post("/auth/refresh", json={"refresh_token": ben["refresh_token"]}).is_success


def test_a_wrong_password_deletes_nothing(client, ana):
    response = delete_me(client, ana, "not the password")
    assert response.status_code == 403
    assert response.json() == {"message": "Wrong password. Nothing was deleted."}
    assert client.post("/auth/login", json=ANA).status_code == 200


def test_it_needs_a_signed_in_user(client, ana):
    assert delete_me(client, None, ANA["password"]).status_code == 401
    assert client.post("/auth/login", json=ANA).status_code == 200


def test_it_is_not_a_second_place_to_guess_passwords(client, ana):
    assert [delete_me(client, ana, "guess").status_code for _ in range(6)] == [403] * 5 + [429]
    assert client.post("/auth/login", json=ANA).status_code == 429


def test_the_email_can_be_used_again(client, ana):
    delete_me(client, ana, ANA["password"])
    assert client.post("/auth/register", json=ANA).status_code == 201


def test_every_table_about_a_user_is_deleted_with_them():
    """Fails when a new table refers to users without ON DELETE CASCADE."""
    for table in Base.metadata.tables.values():
        for key in table.foreign_keys:
            if key.column.table.name == "users":
                assert key.ondelete == "CASCADE", table.name
