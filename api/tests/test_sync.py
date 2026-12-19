"""Push and pull against a real PostgreSQL database."""

import json
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker

from pitaka_api.db import get_session
from pitaka_api.main import app
from pitaka_api.models import Base, Synced, Transaction, User, Wallet
from pitaka_api.routers.sync import TABLES

ANA = {"email": "ana@example.com", "password": "correct horse battery"}
BEN = {"email": "ben@example.com", "password": "another long password"}
T0 = 1_765_000_000_000


def base(**fields):
    return {
        "id": str(uuid4()),
        "created_at": T0,
        "updated_at": T0,
        "deleted_at": None,
    } | fields


def wallet(**fields):
    return (
        base(
            name="Cash",
            type="cash",
            color="graphite",
            icon="cash-outline",
            opening_balance_centavos=0,
            archived=False,
            sort_order=0,
            credit_limit_centavos=None,
            preset_id=None,
            card_network=None,
            last4=None,
        )
        | fields
    )


def category(**fields):
    return (
        base(
            name="Food",
            kind="expense",
            icon="restaurant-outline",
            is_default=True,
            archived=False,
            sort_order=0,
        )
        | fields
    )


def expense(w, c, **fields):
    return (
        base(
            type="expense",
            amount_centavos=12_550,
            wallet_id=w["id"],
            to_wallet_id=None,
            category_id=c["id"],
            note="Jollibee 🍗",
            occurred_at=T0,
            source="manual",
            bill_id=None,
        )
        | fields
    )


def budget(c, **fields):
    return base(category_id=c["id"], amount_centavos=500_000) | fields


def bill(w, c, **fields):
    return (
        base(
            name="Meralco",
            amount_centavos=180_000,
            wallet_id=w["id"],
            category_id=c["id"],
            due_day=31,
            remind_days_before=1,
            last_paid_month="2026-11",
            active=True,
        )
        | fields
    )


class Device:
    """One signed-in phone."""

    def __init__(self, client, account):
        self.client = client
        client.post("/auth/register", json=account)
        token = client.post("/auth/login", json=account).json()["access_token"]
        self.headers = {"Authorization": f"Bearer {token}"}

    def push(self, since, **changes):
        body = {"since": since, **changes}
        # json.dumps, not json=: it escapes half an emoji the way a phone does, httpx refuses to.
        headers = {**self.headers, "Content-Type": "application/json"}
        return self.client.post("/sync/push", content=json.dumps(body), headers=headers)

    def pull(self, since=0, **params):
        params = {"since": since, **params}
        return self.client.get("/sync/pull", params=params, headers=self.headers)


def assert_refused(response, record):
    """Refused because of that record, not for some other reason."""
    assert response.status_code == 422, response.text
    assert all(field.startswith(record) for field in response.json()["errors"]), response.text


@pytest.fixture
def ana(client):
    return Device(client, ANA)


def test_everything_comes_back_exactly_as_sent(ana):
    w, card = wallet(), wallet(name="BPI", type="credit", opening_balance_centavos=-50_000)
    card |= {"credit_limit_centavos": 2_000_000, "card_network": "visa", "last4": "0042"}
    c = category()
    sent = {
        "wallets": [w, card],
        "categories": [c],
        "transactions": [
            expense(w, c),
            expense(w, c, type="transfer", category_id=None, to_wallet_id=card["id"], note=None),
        ],
        "budgets": [budget(c)],
        "bills": [bill(w, c)],
    }
    assert ana.push(0, **sent).json() == {"cursor": 7}
    assert ana.pull().json() == {**sent, "cursor": 7, "has_more": False}
    assert ana.pull(7).json() == {
        **{name: [] for name in TABLES},
        "cursor": 7,
        "has_more": False,
    }


def test_an_edit_and_a_delete_reach_the_other_device(ana):
    w, c = wallet(), category()
    e = expense(w, c)
    ana.push(0, wallets=[w], categories=[c], transactions=[e])
    tablet = ana.pull().json()["cursor"]

    e |= {"amount_centavos": 99, "updated_at": T0 + 5}
    ana.push(3, transactions=[e])
    e |= {"deleted_at": T0 + 9, "updated_at": T0 + 9}
    assert ana.push(4, transactions=[e]).json() == {"cursor": 5}

    news = ana.pull(tablet).json()
    assert news["transactions"] == [e]  # once, in its latest state
    assert news["wallets"] == []
    assert news["cursor"] == 5


def test_a_device_that_is_behind_has_to_pull_first(ana):
    mine, theirs = wallet(name="Mine"), wallet(name="Theirs")
    assert ana.push(0, wallets=[theirs]).is_success
    refused = ana.push(0, wallets=[mine])
    assert refused.status_code == 409
    assert refused.json() == {"message": "Another device has newer changes. Pull them first."}

    cursor = ana.pull(0).json()["cursor"]
    assert ana.push(cursor, wallets=[mine]).json() == {"cursor": 2}


def test_sending_again_after_a_lost_reply_is_safe(ana):
    w = wallet()
    ana.push(0, wallets=[w])
    assert ana.push(0, wallets=[w]).status_code == 409  # the first one did arrive
    assert ana.pull(0).json()["wallets"] == [w]
    ana.push(1, wallets=[w])
    assert ana.pull(0).json()["wallets"] == [w]


def test_an_empty_push_changes_nothing(ana):
    assert ana.push(0).json() == {"cursor": 0}


def test_one_bad_record_refuses_the_whole_push(ana):
    w, c = wallet(), category()
    unknown = expense({"id": str(uuid4())}, c)
    response = ana.push(0, wallets=[w], categories=[c], transactions=[unknown])
    assert response.status_code == 422
    assert "hasn't been sent yet" in response.json()["message"]
    assert ana.pull().json()["wallets"] == []
    assert ana.push(0, wallets=[w]).json() == {"cursor": 1}  # no revisions were used up


def test_pages_cover_everything_once(ana):
    w, c = wallet(), category()
    spent = [expense(w, c, note=str(n)) for n in range(8)]
    ana.push(0, wallets=[w], categories=[c], transactions=spent)
    # The wallet is now newer than the expenses that use it.
    ana.push(10, wallets=[w | {"name": "Pocket"}])

    seen, cursor, more, pages = [], 0, True, 0
    while more:
        page = ana.pull(cursor, limit=4).json()
        records = [(name, r["id"]) for name in TABLES for r in page[name]]
        assert len(records) <= 4
        seen += records
        cursor, more, pages = page["cursor"], page["has_more"], pages + 1
    assert pages == 3
    assert len(seen) == len(set(seen)) == 10
    assert cursor == 11


def test_a_device_ahead_of_the_server_is_told_to_start_over(ana):
    assert ana.pull(5).status_code == 409


def test_accounts_never_see_or_touch_each_other(client, ana):
    ben = Device(client, BEN)
    w, c = wallet(), category()
    ana.push(0, wallets=[w], categories=[c])

    assert ben.pull().json()["wallets"] == []
    # Ben reuses Ana's ids: he gets his own rows, hers don't change.
    assert ben.push(0, wallets=[w | {"name": "Ben's"}]).is_success
    assert ana.pull().json()["wallets"] == [w]
    # And he can't attach anything to a category only she has.
    assert ben.push(1, budgets=[budget(c)]).status_code == 422


def test_sync_needs_a_signed_in_user(client):
    assert client.get("/sync/pull").status_code == 401
    assert client.post("/sync/push", json={"since": 0}).status_code == 401


def test_deleting_the_account_deletes_its_records(client, ana, session):
    w, c = wallet(), category()
    ana.push(
        0,
        wallets=[w],
        categories=[c],
        transactions=[expense(w, c)],
        budgets=[budget(c)],
        bills=[bill(w, c)],
    )
    body = {"password": ANA["password"]}
    assert client.request("DELETE", "/me", headers=ana.headers, json=body).status_code == 204
    for model in TABLES.values():
        assert session.scalars(select(model)).all() == []


@pytest.mark.parametrize(
    "fields",
    [
        {"amount_centavos": 0},
        {"amount_centavos": 1_000_000_001},
        {"amount_centavos": 12.5},
        {"amount_centavos": "100"},
        {"category_id": None},
        {"type": "transfer"},
        {"to_wallet_id": str(uuid4())},
        {"note": "x" * 201},
        {"note": "null \x00 character"},
        {"note": "half an emoji \ud83c"},
        {"occurred_at": -1},
        {"updated_at": 10**18},
        {"source": "import"},
        {"id": "not-an-id"},
        {"merchant": "a field this server doesn't know"},
    ],
)
def test_refuses_a_transaction_the_phone_could_not_have_saved(ana, fields):
    w, c = wallet(), category()
    response = ana.push(0, wallets=[w], categories=[c], transactions=[expense(w, c) | fields])
    assert_refused(response, "transactions.0")
    assert ana.pull().json()["cursor"] == 0


@pytest.mark.parametrize(
    "fields",
    [
        {"name": "   "},
        {"name": "x" * 41},
        {"opening_balance_centavos": -1},
        {"type": "credit", "opening_balance_centavos": 1},
        {"credit_limit_centavos": 100},
        {"last4": "1234"},
        {"type": "bank", "last4": "12345"},
        {"archived": 1},
        {"sort_order": 2**40},
    ],
)
def test_refuses_a_wallet_the_phone_could_not_have_saved(ana, fields):
    assert_refused(ana.push(0, wallets=[wallet(**fields)]), "wallets.0")


@pytest.mark.parametrize(
    "fields",
    [{"due_day": 32}, {"remind_days_before": 8}, {"last_paid_month": "2026-13"}, {"name": ""}],
)
def test_refuses_a_bill_the_phone_could_not_have_saved(ana, fields):
    w, c = wallet(), category()
    response = ana.push(0, wallets=[w], categories=[c], bills=[bill(w, c, **fields)])
    assert_refused(response, "bills.0")


def test_limits_the_size_of_a_push_and_refuses_repeats(ana):
    assert ana.push(0, wallets=[wallet() for _ in range(500)]).json() == {"cursor": 500}
    too_many = ana.push(500, wallets=[wallet() for _ in range(501)])
    assert too_many.status_code == 422
    assert "at most 500" in too_many.json()["message"]
    w = wallet()
    assert ana.push(500, wallets=[w, w]).status_code == 422


def test_the_database_checks_the_money_rules_too(ana, session):
    user_id = session.scalar(select(User.id))
    good = wallet()
    ana.push(0, wallets=[good])
    common = {"created_at": T0, "updated_at": T0, "user_id": user_id, "rev": 2}
    fields = {k: v for k, v in wallet(opening_balance_centavos=-1).items() if k not in common}
    session.add(Wallet(**common, **fields | {"id": uuid4()}))
    with pytest.raises(IntegrityError, match="wallets_opening_balance"):
        session.commit()
    session.rollback()
    half = Transaction(
        **common,
        id=uuid4(),
        type="expense",
        amount_centavos=1,
        wallet_id=session.scalar(select(Wallet.id)),
        occurred_at=T0,
        source="manual",
    )
    session.add(half)
    with pytest.raises(IntegrityError, match="transactions_shape"):
        session.commit()
    session.rollback()


def test_of_simultaneous_pushes_exactly_one_wins(engine, ana):
    """Each request gets its own database connection, as in production."""
    make = sessionmaker(bind=engine, expire_on_commit=False)

    def own_session():
        with make() as s:
            yield s

    app.dependency_overrides[get_session] = own_session
    client = TestClient(app)
    wallets = [wallet(name=f"Phone {n}") for n in range(8)]

    def push(w):
        body = {"since": 0, "wallets": [w]}
        return client.post("/sync/push", json=body, headers=ana.headers).status_code

    with ThreadPoolExecutor(8) as pool:
        codes = sorted(pool.map(push, wallets))
    assert codes == [200] + [409] * 7
    pulled = client.get("/sync/pull", headers=ana.headers).json()
    assert len(pulled["wallets"]) == 1
    assert pulled["cursor"] == 1


def test_every_synced_table_is_part_of_sync():
    """Fails when a new synced table is forgotten in push and pull."""
    synced = {m.class_.__tablename__ for m in Base.registry.mappers if issubclass(m.class_, Synced)}
    assert synced == set(TABLES)
