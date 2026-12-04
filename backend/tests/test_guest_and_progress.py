import os
os.environ.setdefault("API_MAX_RETRIES", "1")
os.environ.setdefault("API_RETRY_DELAY", "0.05")

import pytest
from fastapi.testclient import TestClient
from sqlmodel import SQLModel, create_engine, Session, select

from database import get_session
from main import app
from models import User, Vision, KakeiboTransaction, FiveAssetsLog
from utils.auth_helper import hash_password, create_jwt_token, decode_jwt_token

TEST_DB_FILE = "test_guest_cleanup.db"
test_engine = create_engine(f"sqlite:///{TEST_DB_FILE}", connect_args={"check_same_thread": False})


@pytest.fixture(name="session")
def session_fixture():
    if os.path.exists(TEST_DB_FILE):
        try:
            os.remove(TEST_DB_FILE)
        except Exception:
            pass

    test_engine.dispose()
    SQLModel.metadata.create_all(test_engine)

    with Session(test_engine) as session:
        yield session

    SQLModel.metadata.drop_all(test_engine)
    test_engine.dispose()
    if os.path.exists(TEST_DB_FILE):
        try:
            os.remove(TEST_DB_FILE)
        except Exception:
            pass


@pytest.fixture(name="client")
def client_fixture(session):
    def get_session_override():
        return session

    app.dependency_overrides[get_session] = get_session_override
    client = TestClient(app)
    yield client
    app.dependency_overrides.clear()


def test_guest_login_and_logout_deletes_only_guest_data(client, session):
    # 通常ユーザーとデータを作成
    regular_user = User(
        username="alice",
        email="alice@example.com",
        hashed_password=hash_password("secret123"),
        is_guest=False,
    )
    session.add(regular_user)
    session.commit()
    session.refresh(regular_user)

    regular_vision = Vision(
        user_id=regular_user.id,
        content="通常ユーザーの目標",
        term="long",
        desire_level=5,
    )
    session.add(regular_vision)
    session.commit()

    # 1. ゲストログイン
    res = client.post("/api/v1/auth/guest")
    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    assert body["is_guest"] is True
    assert body["username"] == "Guest"

    guest_token = body["token"]
    payload = decode_jwt_token(guest_token)
    assert payload is not None
    guest_user_id = payload["user_id"]
    assert guest_user_id != regular_user.id

    # 2. ゲストユーザーとしてデータ作成
    guest_vision = Vision(
        user_id=guest_user_id,
        content="ゲストの一時目標",
        term="short",
        desire_level=3,
    )
    guest_tx = KakeiboTransaction(
        user_id=guest_user_id,
        amount=1000,
        category="食費",
        note="テストランチ",
    )
    guest_fin = FiveAssetsLog(
        user_id=guest_user_id,
        noise_expense=1000,
        investment_amount=0,
        side_income=0,
    )
    session.add(guest_vision)
    session.add(guest_tx)
    session.add(guest_fin)
    session.commit()

    # 3. ゲストの初期サマリーで進捗 0.0%（実績0件）と動的ユーザー名を検証
    summary_res = client.get(
        "/api/v1/summary",
        headers={"Authorization": f"Bearer {guest_token}"},
    )
    assert summary_res.status_code == 200
    summary_data = summary_res.json()["data"]
    assert summary_data["progress"] == 0.0
    assert summary_data["username"] == "Guest"
    assert summary_data["remaining_days"] is None

    # 4. ゲストログアウトでゲストデータとゲストユーザー本体が全削除されることを検証
    logout_res = client.post(
        "/api/v1/auth/guest/logout",
        headers={"Authorization": f"Bearer {guest_token}"},
    )
    assert logout_res.status_code == 200
    assert logout_res.json()["success"] is True
    assert logout_res.json()["deleted_records"] >= 4

    assert session.exec(select(Vision).where(Vision.user_id == guest_user_id)).all() == []
    assert session.exec(select(KakeiboTransaction).where(KakeiboTransaction.user_id == guest_user_id)).all() == []
    assert session.exec(select(FiveAssetsLog).where(FiveAssetsLog.user_id == guest_user_id)).all() == []
    assert session.get(User, guest_user_id) is None

    # 5. 通常ユーザーのデータは一切影響を受けないことを検証
    assert len(session.exec(select(Vision).where(Vision.user_id == regular_user.id)).all()) == 1
    assert session.get(User, regular_user.id) is not None


def test_regular_user_cannot_call_guest_logout(client, session):
    regular_user = User(
        username="bob",
        email="bob@example.com",
        hashed_password=hash_password("secret123"),
        is_guest=False,
    )
    session.add(regular_user)
    session.commit()
    session.refresh(regular_user)

    token = create_jwt_token({
        "user_id": regular_user.id,
        "username": regular_user.username,
        "is_guest": False,
    })

    res = client.post(
        "/api/v1/auth/guest/logout",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 403
    assert session.get(User, regular_user.id) is not None
