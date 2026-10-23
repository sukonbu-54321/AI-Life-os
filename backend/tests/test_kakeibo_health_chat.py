import pytest
from fastapi.testclient import TestClient
from sqlmodel import SQLModel, create_engine, Session, select
from database import get_session
from main import app
from models import Health, SelfInvestment, KakeiboBudget, KakeiboTransaction, KakeiboFixedCost, ThoughtMessage
from datetime import datetime
from unittest.mock import patch, AsyncMock

TEST_DB_FILE = "test_database_new.db"
test_engine = create_engine(f"sqlite:///{TEST_DB_FILE}", connect_args={"check_same_thread": False})

@pytest.fixture(name="session")
def session_fixture():
    import os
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
    from dependencies import get_current_user_id, get_current_username
    app.dependency_overrides[get_session] = get_session_override
    app.dependency_overrides[get_current_user_id] = lambda: 1
    app.dependency_overrides[get_current_username] = lambda: "すこんぶ"
    client = TestClient(app)
    yield client
    app.dependency_overrides.clear()

# --- 1. 朝活から自己投資へのデータ連携ロジックのテスト ---
def test_health_morning_activity_linkage(client, session):
    health_payload = {
        "excellent": True,
        "good": False,
        "bad": False,
        "note": None,
        "sleep_hours": 8.5,
        "sleep_note": "Nellマットレス最高！",
        "morning_activity": "朝のジムで筋トレ"
    }
    
    response = client.post("/api/v1/health", json=health_payload)
    assert response.status_code == 200
    res_data = response.json()
    assert res_data["success"] is True
    assert res_data["data"]["sleep_hours"] == 8.5
    assert res_data["data"]["morning_activity"] == "朝のジムで筋トレ"
    assert "recommendation" in res_data["data"]

    # データベースに SelfInvestment が自動追加されたか検証
    stmt = select(SelfInvestment).where(SelfInvestment.activity_name == "朝活連動: 朝のジムで筋トレ")
    investment = session.exec(stmt).first()
    assert investment is not None
    assert investment.duration_minutes == 60
    assert investment.impact_score == 0.001
    assert investment.category == "運動"

# --- 2. 家計簿サマリー・固定費自動記録のテスト ---
def test_kakeibo_summary_and_fixed_cost_auto_logging(client, session):
    # 予算設定
    current_month = datetime.now().strftime("%Y-%m")
    budget_res = client.post("/api/v1/kakeibo/budget", json={"amount": 120000, "month": current_month})
    assert budget_res.status_code == 201
    
    # 固定費設定
    fixed_res = client.post("/api/v1/kakeibo/fixed-cost", json={
        "amount": 8000,
        "category": "固定費",
        "note": "ネット代（自動記録）",
        "day_of_month": 5
    })
    assert fixed_res.status_code == 201

    # サマリー取得（この時点で固定費が自動記録される）
    summary_res = client.get("/api/v1/kakeibo/summary")
    assert summary_res.status_code == 200
    summary_data = summary_res.json()
    assert summary_data["success"] is True
    assert summary_data["data"]["monthly_budget"] == 120000
    
    # 自動記録された固定費（ネット代）の合計支出を検証 (デフォルト設定は追加されていないため、8000円)
    assert summary_data["data"]["total_spent"] == 8000
    assert summary_data["data"]["remaining_budget"] == 120000 - 8000

# --- 3. AI参謀チャットエンドポイントのテスト ---
@patch("routers.thought.chat_with_ollama", new_callable=AsyncMock)
def test_thought_chat_endpoint(mock_chat, client, session):
    mock_chat.return_value = "これはAIの回答です。"
    chat_payload = {"message": "自己分析の方法を教えて"}
    response = client.post("/api/v1/thought/chat", json=chat_payload)
    assert response.status_code == 200
    res_data = response.json()
    assert res_data["success"] is True
    assert res_data["reply"] == "これはAIの回答です。"
    
    # データベースに会話が保存されない仕様（揮発性）になったため、保存件数が0であることを検証
    stmt = select(ThoughtMessage).order_by(ThoughtMessage.recorded_at.asc())
    messages = session.exec(stmt).all()
    assert len(messages) == 0
