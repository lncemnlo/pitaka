from fastapi import FastAPI, HTTPException, status
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from . import errors
from .db import SessionDep
from .routers import accounts, sync

app = FastAPI(title="Pitaka API", version="0.1.0")
errors.install(app)
app.include_router(accounts.router)
app.include_router(sync.router)


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    """The process is up. Doesn't touch the database."""
    return {"status": "ok"}


@app.get("/health/ready", tags=["health"])
def ready(session: SessionDep) -> dict[str, str]:
    """The API can serve requests: the database answers."""
    try:
        session.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "The database isn't answering. Try again soon."
        ) from exc
    return {"status": "ready"}
