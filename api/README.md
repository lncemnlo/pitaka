# Pitaka API

FastAPI + PostgreSQL backend for Pitaka v2. The phone app uses it when built
with `EXPO_PUBLIC_API_URL`; without that, the app is fully offline.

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

### Or with Docker

Starts the API with its own PostgreSQL and runs the migrations. Set `PITAKA_DB_PASSWORD` and
`PITAKA_JWT_SECRET` in `.env` first.

```bash
docker compose up --build
```

## How sync works

- Every saved record gets the account's next revision number (`rev`). `GET /sync/pull?since=12`
  returns what was saved after revision 12, deleted records included, and the `cursor` to use next
  time. `has_more` means pull again.
- `POST /sync/push` takes up to 500 records and the last `cursor` as `since`. It saves all of them
  or none, and answers 409 if another device has pushed since. The device then pulls, keeps the
  later edit of each record, and pushes again.
- Two devices can each make a "Food" category offline. The server keeps both; merging them is the
  phone's job.

## Checks

```bash
uv run ruff check . && uv run ruff format --check .
uv run pytest             # uses PITAKA_TEST_DATABASE_URL, a database it may wipe
```
