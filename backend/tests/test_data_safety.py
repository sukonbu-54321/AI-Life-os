"""データ消失・ユーザー間混在の再発防止テスト"""
import base64
import uuid
from datetime import date, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.engine.reflection import Inspector
from sqlalchemy.exc import OperationalError
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine, select

import database
from main import app
from models import KakeiboTransaction, LifeStatusLog, Routine
from routers import health as health_router
from utils.auth_helper import create_jwt_token

IMAGE_BYTES = b"\xff\xd8\xff-test-image"
DATA_URL = "data:image/jpeg;base64," + base64.b64encode(IMAGE_BYTES).decode()


@pytest.fixture(name="engine")
def engine_fixture():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    SQLModel.metadata.create_all(engine)
    yield engine
    engine.dispose()


@pytest.fixture(name="client")
def client_fixture(engine, monkeypatch):
    # CI では開発用フォールバックが有効なため、認証必須の挙動を検証できるよう無効化する
    monkeypatch.setenv("ALLOW_AUTH_FALLBACK", "false")

    def get_session_override():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[database.get_session] = get_session_override
    yield TestClient(app, follow_redirects=False)
    app.dependency_overrides.clear()


def auth(user_id: int) -> dict:
    return {"Authorization": f"Bearer {create_jwt_token({'user_id': user_id, 'username': f'user{user_id}'})}"}


# --- 1. スキーマ移行の失敗でデータを消さない ---
def test_migration_keeps_data_when_inspection_fails(engine, monkeypatch):
    with Session(engine) as session:
        session.add(Routine(user_id=1, title="朝の散歩"))
        session.commit()

    original = Inspector.get_columns

    def flaky_get_columns(self, table_name, *args, **kwargs):
        if table_name == "routine":
            raise OperationalError("SELECT", {}, Exception("connection reset"))
        return original(self, table_name, *args, **kwargs)

    monkeypatch.setattr(database, "engine", engine)
    monkeypatch.setattr(Inspector, "get_columns", flaky_get_columns)
    database.migrate_database()

    with Session(engine) as session:
        assert [r.title for r in session.exec(select(Routine)).all()] == ["朝の散歩"]


def test_failed_table_does_not_block_other_migrations(engine, monkeypatch):
    with engine.begin() as conn:
        conn.execute(text("DROP TABLE thoughtmessage"))
        conn.execute(text("CREATE TABLE thoughtmessage (id INTEGER PRIMARY KEY, content VARCHAR)"))
        conn.execute(text("INSERT INTO thoughtmessage (content) VALUES ('旧データ')"))

    original = Inspector.get_columns

    def flaky_get_columns(self, table_name, *args, **kwargs):
        if table_name == "routine":
            raise OperationalError("SELECT", {}, Exception("connection reset"))
        return original(self, table_name, *args, **kwargs)

    monkeypatch.setattr(database, "engine", engine)
    monkeypatch.setattr(Inspector, "get_columns", flaky_get_columns)
    database.migrate_database()

    with engine.connect() as conn:
        assert conn.execute(text("SELECT content, user_id FROM thoughtmessage")).all() == [("旧データ", 1)]


# --- 3. 食事画像は本人だけが取得できる ---
def save_image(engine, user_id: int, value: str) -> str:
    with Session(engine) as session:
        log = LifeStatusLog(
            user_id=user_id, date=date.today(), sleep_hours=7, water_intake=2, meal_quality="clean", daily_image=value
        )
        session.add(log)
        session.commit()
        return f"/api/v1/status/image/{log.id}"


def test_image_requires_auth_and_ownership(client, engine):
    url = save_image(engine, 1, DATA_URL)

    assert client.get(url).status_code == 401
    assert client.get(url, headers=auth(2)).status_code == 404

    res = client.get(url, headers=auth(1))
    assert res.status_code == 200
    assert res.content == IMAGE_BYTES
    assert res.headers["content-type"] == "image/jpeg"
    assert "no-store" in res.headers["cache-control"]


def test_uploaded_image_round_trip(client, monkeypatch, tmp_path):
    monkeypatch.setattr(health_router, "UPLOAD_DIR", str(tmp_path))
    uploaded = client.post(
        "/api/v1/status/upload-image", files={"file": ("a.jpg", IMAGE_BYTES, "image/jpeg")}, headers=auth(1)
    ).json()
    saved = client.post("/api/v1/status", headers=auth(1), json={
        "date": date.today().isoformat(), "sleep_hours": 7, "water_intake": 2, "exercise_minutes": 0,
        "meal_quality": "clean", "daily_image": uploaded["image_url"],
    }).json()
    url = f"/api/v1/status/image/{saved['data']['id']}"

    assert client.get(url, headers=auth(1)).content == IMAGE_BYTES
    assert client.get(url, headers=auth(2)).status_code == 404


@pytest.mark.parametrize("value", [
    "https://evil.example/phishing",
    "https://evil.example/static/uploads/../../database.py",
    f"https://evil.example/static/uploads/{uuid.uuid4().hex}.jpg",
    "data:image/svg+xml;base64,PHN2Zy8+",
    "data:text/html;base64,PHNjcmlwdD4=",
    "data:image/png;base64,!!!",
    "http://[broken",
])
def test_image_never_redirects_or_serves_untrusted_value(client, engine, value):
    res = client.get(save_image(engine, 1, value), headers=auth(1))
    assert res.status_code == 404
    assert "location" not in res.headers


# --- 4. サマリー取得 (GET) で手入力の取引を消さない ---
def rows(engine) -> list[tuple[int, bool]]:
    with Session(engine) as session:
        return sorted((t.amount, t.is_fixed_cost) for t in session.exec(select(KakeiboTransaction)).all())


def add_fixed_cost(client, amount: int, note: str = "ジム"):
    res = client.post("/api/v1/kakeibo/fixed-cost", headers=auth(1), json={
        "amount": amount, "category": "固定費", "note": note, "day_of_month": 31,
    })
    assert res.status_code == 201


def add_manual(client, amount: int, is_fixed: bool = False, note: str = "ジム"):
    res = client.post("/api/v1/kakeibo/transaction", headers=auth(1), json={
        "amount": amount, "category": "食費", "note": note, "isFixedCost": is_fixed,
    })
    assert res.status_code == 201


def get_total(client) -> int:
    res = client.get("/api/v1/kakeibo/summary", headers=auth(1))
    assert res.status_code == 200
    return res.json()["data"]["total_spent"]


def test_summary_keeps_manual_transactions_with_same_note(client, engine):
    add_manual(client, 100)
    add_manual(client, 200)
    add_manual(client, 7900, is_fixed=True)
    add_fixed_cost(client, 8000)

    for _ in range(3):
        assert get_total(client) == 16200
    assert rows(engine) == [(100, False), (200, False), (7900, True), (8000, True)]


def test_summary_does_not_double_count_manual_fixed_cost(client, engine):
    add_fixed_cost(client, 8000)
    assert get_total(client) == 8000
    add_manual(client, 8000, is_fixed=True)

    assert get_total(client) == 8000
    assert rows(engine) == [(8000, True)]


def test_summary_cleans_up_only_duplicated_auto_entries(client, engine):
    add_fixed_cost(client, 8000)
    add_fixed_cost(client, 3000)  # 同名・別金額の固定費は両方残る
    first_of_month = datetime(date.today().year, date.today().month, 1)
    with Session(engine) as session:
        for _ in range(3):  # 同時アクセスで重複した自動計上
            session.add(KakeiboTransaction(
                user_id=1, amount=8000, category="固定費", note="ジム", is_fixed_cost=True, recorded_at=first_of_month
            ))
        session.commit()

    for _ in range(2):
        assert get_total(client) == 11000
    assert rows(engine) == [(3000, True), (8000, True)]
