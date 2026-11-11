# pyrefly: ignore [missing-import]
import pytest
import os
os.environ.setdefault("API_MAX_RETRIES", "1")
os.environ.setdefault("API_RETRY_DELAY", "0.05")
from fastapi.testclient import TestClient
# pyrefly: ignore [missing-import]
from sqlmodel import SQLModel, create_engine, Session
from database import get_session
from main import app
from models import CalendarEvent, Health, Vision, SelfInvestment, DailyInsight
from datetime import datetime
from unittest.mock import patch

# テスト用の一時的なデータベースファイルのセットアップ
# SQLiteのインメモリ(:memory:)は接続ごとにDBが消滅する性質があるため、ファイルベースで確実にテーブルを永続化
TEST_DB_FILE = "test_database.db"
test_engine = create_engine(f"sqlite:///{TEST_DB_FILE}", connect_args={"check_same_thread": False})

@pytest.fixture(name="session")
def session_fixture():
    # 前回の異常終了時などのゴミが残っていれば削除
    if os.path.exists(TEST_DB_FILE):
        try:
            os.remove(TEST_DB_FILE)
        except Exception:
            pass

    test_engine.dispose()
    SQLModel.metadata.create_all(test_engine)
    
    with Session(test_engine) as session:
        yield session
        
    # テスト終了後にDBテーブルをクリーンアップしてファイルを削除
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

# --- 1. カレンダーAPIの正常系テスト (CRUD) ---
# カレンダーAPIは spoke-calendar 独立サービスへ移行したため、このテストは中央バックエンドからは除外します。

# --- 2. サマリーAPIの正常系テスト (空DB) ---
def test_summary_empty_db(client):
    # データが何もなくてもNull-safetyによりクラッシュしないか検証
    response = client.get("/api/v1/summary")
    assert response.status_code == 200
    res_data = response.json()
    assert res_data["success"] is True
    assert res_data["data"]["latest_health"] is None
    assert res_data["data"]["latest_vision"] is None
    assert res_data["data"]["latest_insight"] is None
    assert isinstance(res_data["data"]["progress"], float)

# --- 3. サマリーAPIの正常系テスト (データあり) ---
@patch("routers.summary.fetch_latest_health")
@patch("routers.summary.fetch_latest_pdca")
@patch("routers.summary.fetch_latest_insight")
@patch("routers.summary.fetch_total_pomodoros")
@patch("routers.summary.fetch_spoke_calendar_events")
@patch("routers.summary.fetch_recent_finance")
@patch("routers.summary.fetch_kakeibo_summary")
def test_summary_with_data(
    mock_kakeibo_summary,
    mock_recent_finance,
    mock_calendar_events,
    mock_total_pomodoros,
    mock_insight,
    mock_pdca,
    mock_health,
    client, 
    session
):
    mock_health.return_value = {"excellent": True, "note": None, "sleep_hours": 7.5, "water_intake": 2.2, "meal_quality": "clean"}
    mock_pdca.return_value = {"plan_task": "テストタスク", "pomodoro_count": 2}
    mock_insight.return_value = {"content": "小さく始めることの大切さ", "category": "insight"}
    mock_total_pomodoros.return_value = 2
    mock_calendar_events.return_value = [
        {"title": "本を読む", "is_completed": True, "start_time": "2026-05-18T09:00:00"}
    ]
    mock_recent_finance.return_value = []
    mock_kakeibo_summary.return_value = {
        "monthly_budget": 120000,
        "total_spent": 8000,
        "remaining_budget": 112000,
        "status": "順調！",
        "free_defense_balance": 54000,
        "survival_runway": 5.4
    }

    # テスト用データの挿入 (HubのVisionはローカルDBにあるため、Visionのみ挿入)
    vision = Vision(content="サイドFIRE達成", term="long", desire_level=5)
    session.add(vision)
    session.commit()

    # BFFサマリーAPIをコール
    response = client.get("/api/v1/summary")
    assert response.status_code == 200
    res_data = response.json()
    assert res_data["success"] is True
    
    # 登録された値が正しくマッピングされ、バグなく返却されているか検証
    assert res_data["data"]["latest_health"]["excellent"] is True
    assert res_data["data"]["latest_vision"]["content"] == "サイドFIRE達成"
    assert res_data["data"]["latest_insight"]["content"] == "小さく始めることの大切さ"
    assert res_data["data"]["kakeibo_summary"]["survival_runway"] == 5.4
    
    # 各種進捗計算が正しく動いているか
    assert res_data["data"]["progress"] > 0
