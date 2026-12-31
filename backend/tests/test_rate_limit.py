"""認証エンドポイントの試行回数制限"""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

import database
from main import app
from utils import rate_limit


@pytest.fixture(name="client")
def client_fixture(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    SQLModel.metadata.create_all(engine)

    def get_session_override():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[database.get_session] = get_session_override
    monkeypatch.setattr(rate_limit.time, "time", lambda: 1_800_000_000)
    yield TestClient(app)
    app.dependency_overrides.clear()
    engine.dispose()


def login(client, name, ip):
    return client.post(
        "/api/v1/auth/login",
        json={"username_or_email": name, "password": "wrong-password"},
        headers={"CloudFront-Viewer-Address": f"{ip}:5000"},
    )


def test_login_is_limited_per_ip_and_resets_next_window(client, monkeypatch):
    assert [login(client, f"u{i}", "192.0.2.1").status_code for i in range(20)] == [401] * 20
    blocked = login(client, "other", "192.0.2.1")
    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) > 0
    assert login(client, "other", "192.0.2.2").status_code == 401

    monkeypatch.setattr(rate_limit.time, "time", lambda: 1_800_000_900)
    assert login(client, "other", "192.0.2.1").status_code == 401


def test_login_is_limited_per_account_across_ips(client):
    codes = [login(client, "victim", f"198.51.100.{i}").status_code for i in range(31)]
    assert codes == [401] * 30 + [429]


@pytest.mark.parametrize("path, limit, body", [
    ("guest", 10, None),
    ("register", 5, {"username": "a", "email": "a@example.com", "password": "password123"}),
])
def test_guest_and_register_are_limited_per_ip(client, path, limit, body):
    codes = [client.post(f"/api/v1/auth/{path}", json=body).status_code for _ in range(limit + 1)]
    assert 429 not in codes[:limit]
    assert codes[limit] == 429
