from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from pitaka_api.db import get_session
from pitaka_api.main import app


def test_health(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_ready_when_the_database_answers(client):
    response = client.get("/health/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ready"}


def test_not_ready_when_the_database_is_down(client):
    # Port 1 refuses connections, so this is a real connection failure.
    dead = create_engine("postgresql+psycopg://nobody@127.0.0.1:1/none")
    app.dependency_overrides[get_session] = lambda: Session(dead)

    response = client.get("/health/ready")

    assert response.status_code == 503
    assert response.json() == {"message": "The database isn't answering. Try again soon."}
    assert client.get("/health").status_code == 200  # the process itself is still up


def test_unknown_paths_use_the_same_error_shape(client):
    response = client.get("/nope")
    assert response.status_code == 404
    assert response.json() == {"message": "Not Found"}
