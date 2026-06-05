# pyrefly: ignore [missing-import]
import pytest
import os
from fastapi.testclient import TestClient
# pyrefly: ignore [missing-import]
from sqlmodel import SQLModel, create_engine, Session
from database import get_session
from main import app
from models import CalendarEvent, Health, Vision, SelfInvestment, DailyInsight
from datetime import datetime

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

    SQLModel.metadata.create_all(test_engine)
    
    with Session(test_engine) as session:
        yield session
        
    # テスト終了後にDBテーブルをクリーンアップしてファイルを削除
    SQLModel.metadata.drop_all(test_engine)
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
def test_summary_with_data(client, session):
    # テスト用データの挿入
    health = Health(excellent=True, note=None)
    vision = Vision(content="サイドFIRE達成", term="long", desire_level=5)
    insight = DailyInsight(content="小さく始めることの大切さ", action_change="翌朝タスクの最小化")
    invest = SelfInvestment(activity_name="Pythonのテストコード作成", duration_minutes=45, category="学習", impact_score=0.00075)
    event = CalendarEvent(title="本を読む", start_time=datetime(2026, 5, 18, 9, 0), end_time=datetime(2026, 5, 18, 10, 0), is_completed=True)
    
    session.add(health)
    session.add(vision)
    session.add(insight)
    session.add(invest)
    session.add(event)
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
    
    # 各種進捗計算が正しく動いているか
    assert res_data["data"]["progress"] > 0
