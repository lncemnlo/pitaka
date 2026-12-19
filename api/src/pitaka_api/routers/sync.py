"""
Sync between a person's devices (FR-16).

Every saved record gets the account's next revision number, and a device remembers the last one
it has seen. A push only works from the newest revision, so a device always pulls, settles any
conflict (the later edit wins) and merges duplicate names before it can overwrite anything.
"""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError

from ..auth import CurrentUser
from ..db import SessionDep
from ..models import Bill, Budget, Category, Synced, Transaction, User, Wallet
from ..sync_schemas import MAX_RECORDS, PullOut, PushOut, PushRequest

router = APIRouter(prefix="/sync", tags=["sync"])

TABLES: dict[str, type[Synced]] = {
    "wallets": Wallet,
    "categories": Category,
    "transactions": Transaction,
    "budgets": Budget,
    "bills": Bill,
}


@router.post("/push", response_model=PushOut)
def push(payload: PushRequest, user: CurrentUser, session: SessionDep):
    """
    Save changes made on a device: all of them, or none. Answers 409 when another device has
    pushed since; pull, then push again. Sending the same push twice is safe.
    """
    user_id = user.id
    total = sum(len(getattr(payload, name)) for name in TABLES)
    # Takes the revisions and locks the account's row until commit. Of two pushes at the same
    # moment, the second waits here and then no longer matches.
    cursor = session.scalar(
        update(User)
        .where(User.id == user_id, User.sync_rev == payload.since)
        .values(sync_rev=User.sync_rev + total)
        .returning(User.sync_rev)
        .execution_options(synchronize_session=False)
    )
    if cursor is None:
        session.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Another device has newer changes. Pull them first."
        )

    rev = payload.since
    for name, model in TABLES.items():
        rows = []
        for record in getattr(payload, name):
            rev += 1
            rows.append({**record.model_dump(), "user_id": user_id, "rev": rev})
        if not rows:
            continue
        statement = insert(model)
        changed = {column: statement.excluded[column] for column in rows[0] if column not in _KEY}
        session.execute(statement.on_conflict_do_update(index_elements=_KEY, set_=changed), rows)
    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        if "_fk" not in str(exc.orig):
            raise
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Something here uses a wallet or category that hasn't been sent yet.",
        ) from exc
    return PushOut(cursor=cursor)


_KEY = ["user_id", "id"]


@router.get("/pull", response_model=PullOut)
def pull(
    user: CurrentUser,
    session: SessionDep,
    since: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=MAX_RECORDS)] = MAX_RECORDS,
):
    """
    Records saved after `since`, oldest change first, deleted ones included. A record can arrive a
    page before the wallet it uses, so collect every page before saving them.
    """
    # Read first: a push that lands between the queries below is left for the next pull, whole.
    newest = session.scalar(select(User.sync_rev).where(User.id == user.id)) or 0
    if since > newest:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "This device is ahead of the server. Start over from 0."
        )
    found = [
        (record.rev, name, record)
        for name, model in TABLES.items()
        for record in session.scalars(
            select(model)
            .where(model.user_id == user.id, model.rev > since, model.rev <= newest)
            .order_by(model.rev)
            .limit(limit + 1)
        )
    ]
    found.sort(key=lambda item: item[0])
    page = found[:limit]
    has_more = len(found) > limit
    changes = {name: [record for _, table, record in page if table == name] for name in TABLES}
    return PullOut(cursor=page[-1][0] if has_more else newest, has_more=has_more, **changes)
