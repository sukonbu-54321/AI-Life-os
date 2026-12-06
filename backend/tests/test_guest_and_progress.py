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


def test_vision_target_date_and_hub_history_endpoints(client, session):
    guest_res = client.post("/api/v1/auth/guest")
    assert guest_res.status_code == 200
    token = guest_res.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Vision保存 -> summary に target_date と remaining_days が反映されること
    v_res = client.post(
        "/api/v1/vision",
        headers=headers,
        json={
            "content": "AWS認定資格の取得",
            "term": "medium",
            "desireLevel": 5,
            "startDate": "2026-12-01T00:00:00.000Z",
            "targetDate": "2027-06-30T00:00:00.000Z",
        },
    )
    assert v_res.status_code == 200

    sum_res = client.get("/api/v1/summary", headers=headers)
    assert sum_res.status_code == 200
    sum_data = sum_res.json()["data"]
    assert sum_data["latest_vision"] is not None
    assert sum_data["latest_vision"]["target_date"].startswith("2027-06-30")
    assert sum_data["remaining_days"] is not None and sum_data["remaining_days"] > 0

    # 2. 家計簿 取引・固定費・日次資産ログの保存と履歴取得
    tx_res = client.post(
        "/api/v1/kakeibo/transaction",
        headers=headers,
        json={"amount": 1500, "category": "食費", "note": "ランチ", "isFixedCost": False},
    )
    assert tx_res.status_code == 201
    txs_get = client.get("/api/v1/kakeibo/transactions", headers=headers)
    assert txs_get.status_code == 200
    assert len(txs_get.json()["data"]) == 1
    assert txs_get.json()["data"][0]["amount"] == 1500

    fin_get = client.get("/api/v1/kakeibo/finance/history", headers=headers)
    assert fin_get.status_code == 200
    assert len(fin_get.json()["data"]) == 1
    assert fin_get.json()["data"][0]["noise_expense"] == 1500

    fc_res = client.post(
        "/api/v1/kakeibo/fixed-cost",
        headers=headers,
        json={"amount": 50000, "category": "固定費", "note": "家賃", "day_of_month": 25},
    )
    assert fc_res.status_code == 201
    fc_get = client.get("/api/v1/kakeibo/fixed-costs", headers=headers)
    assert fc_get.status_code == 200
    assert len(fc_get.json()["data"]) == 1

    # 3. 学習・PDCA の保存と履歴・XP・ポモドーロ集計取得
    pdca_res = client.post(
        "/api/v1/pdca",
        headers=headers,
        json={
            "date": "2026-12-06",
            "plan_task": "FastAPIテスト作成",
            "pomodoro_count": 2,
            "learned_check": "HubとSpokeの差分確認",
            "next_action": "デプロイ確認",
            "is_success": True,
        },
    )
    assert pdca_res.status_code == 201
    pdca_get = client.get("/api/v1/pdca/history", headers=headers)
    assert pdca_get.status_code == 200
    assert len(pdca_get.json()["data"]) == 1
    assert pdca_get.json()["data"][0]["plan_task"] == "FastAPIテスト作成"

    pomo_get = client.get("/api/v1/pdca/total-pomodoros", headers=headers)
    assert pomo_get.status_code == 200
    assert pomo_get.json()["total"] == 2

    xp_get = client.get("/api/v1/self-investment/xp", headers=headers)
    assert xp_get.status_code == 200
    assert xp_get.json()["success"] is True

    # 4. 健康管理ライフログの保存と履歴取得
    st_res = client.post(
        "/api/v1/status",
        headers=headers,
        json={
            "date": "2026-12-06",
            "sleep_hours": 7.5,
            "water_intake": 2.2,
            "exercise_minutes": 30,
            "meal_quality": "clean",
            "daily_image": None,
        },
    )
    assert st_res.status_code == 201
    st_get = client.get("/api/v1/status/history", headers=headers)
    assert st_get.status_code == 200
    assert len(st_get.json()["data"]) == 1
    assert st_get.json()["data"][0]["sleep_hours"] == 7.5
