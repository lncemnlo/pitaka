# Pitaka API

FastAPI + PostgreSQL backend for Pitaka v2. The phone app doesn't use it yet: v1 is fully offline.

## Run it

Needs [uv](https://docs.astral.sh/uv/) and PostgreSQL 17.

```bash
cd api
cp .env.example .env      # then fill in your database URLs and JWT secret
uv sync
uv run alembic upgrade head
uv run uvicorn pitaka_api.main:app --port 8030
```

Open http://localhost:8030/docs for the API docs.

## Checks

```bash
uv run ruff check . && uv run ruff format --check .
uv run pytest             # uses PITAKA_TEST_DATABASE_URL, a database it may wipe
```
