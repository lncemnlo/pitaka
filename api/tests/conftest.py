"""Tests run the real API against a real PostgreSQL database (PITAKA_TEST_DATABASE_URL)."""

import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

API_DIR = Path(__file__).resolve().parents[1]


def _test_url() -> str:
    """PITAKA_TEST_DATABASE_URL from the environment (CI) or the local .env file."""
    if url := os.environ.get("PITAKA_TEST_DATABASE_URL"):
        return url
    env_file = API_DIR / ".env"
    if env_file.exists():
        for line in env_file.read_text().splitlines():
            key, _, value = line.partition("=")
            if key.strip() == "PITAKA_TEST_DATABASE_URL":
                return value.strip()
    raise RuntimeError("Set PITAKA_TEST_DATABASE_URL to a PostgreSQL database the tests may wipe.")


TEST_URL = _test_url()

# The app reads its settings from the environment; point it at the test database.
os.environ["PITAKA_DATABASE_URL"] = TEST_URL
os.environ["PITAKA_JWT_SECRET"] = "test-only-secret-that-is-long-enough-for-hs256"

from pitaka_api.db import get_session  # noqa: E402
from pitaka_api.main import app  # noqa: E402


@pytest.fixture(scope="session")
def alembic_config() -> Config:
    config = Config(str(API_DIR / "alembic.ini"))
    config.set_main_option("sqlalchemy.url", TEST_URL.replace("%", "%%"))
    return config


@pytest.fixture(scope="session")
def engine(alembic_config):
    command.downgrade(alembic_config, "base")
    command.upgrade(alembic_config, "head")
    engine = create_engine(TEST_URL)
    yield engine
    engine.dispose()


@pytest.fixture
def session(engine) -> Iterator[Session]:
    with engine.begin() as conn:
        conn.execute(text("TRUNCATE users, attempts CASCADE"))
    with sessionmaker(bind=engine, expire_on_commit=False)() as s:
        yield s


@pytest.fixture
def client(session: Session) -> Iterator[TestClient]:
    app.dependency_overrides[get_session] = lambda: session
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
