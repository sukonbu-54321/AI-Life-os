import base64
from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from database import get_session
from dependencies import get_current_user_id
from main import app
from models import LifeStatusLog

IMAGE_BYTES = b"\xff\xd8\xff-test-image"


@pytest.fixture(name="engine")
def engine_fixture():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    SQLModel.metadata.create_all(engine)

    def get_session_override():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_session] = get_session_override
    yield engine
    app.dependency_overrides.clear()
    engine.dispose()


def fetch_image(engine, value: str, viewer_id: int | None):
    with Session(engine) as session:
        log = LifeStatusLog(
            user_id=1, date=date.today(), sleep_hours=7, water_intake=2, meal_quality="clean", daily_image=value
        )
        session.add(log)
        session.commit()
        log_id = log.id
    if viewer_id is not None:
        app.dependency_overrides[get_current_user_id] = lambda: viewer_id
    return TestClient(app, follow_redirects=False).get(f"/api/v1/status/image/{log_id}")


DATA_URL = "data:image/jpeg;base64," + base64.b64encode(IMAGE_BYTES).decode()


def test_owner_gets_image(engine):
    res = fetch_image(engine, DATA_URL, viewer_id=1)
    assert res.status_code == 200
    assert res.content == IMAGE_BYTES


def test_other_user_cannot_get_image(engine):
    assert fetch_image(engine, DATA_URL, viewer_id=2).status_code == 404


def test_image_requires_auth(engine, monkeypatch):
    monkeypatch.setenv("ALLOW_AUTH_FALLBACK", "false")
    assert fetch_image(engine, DATA_URL, viewer_id=None).status_code == 401


def test_image_never_redirects(engine):
    res = fetch_image(engine, "https://evil.example/phishing", viewer_id=1)
    assert res.status_code == 404
    assert "location" not in res.headers
