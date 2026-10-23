import pytest
import os
from fastapi.testclient import TestClient
from sqlmodel import SQLModel, create_engine, Session
from database import get_session
from main import app
from models import CalendarEvent, Routine
from datetime import datetime

TEST_DB_FILE = "test_calendar_spoke.db"
test_engine = create_engine(f"sqlite:///{TEST_DB_FILE}", connect_args={"check_same_thread": False})

@pytest.fixture(name="session")
def session_fixture():
    test_engine.dispose()
    if os.path.exists(TEST_DB_FILE):
        try:
            os.remove(TEST_DB_FILE)
        except Exception:
            pass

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
    from dependencies import get_current_user_id
    def get_session_override():
        return session
    app.dependency_overrides[get_session] = get_session_override
    app.dependency_overrides[get_current_user_id] = lambda: 1
    client = TestClient(app)
    yield client
    app.dependency_overrides.clear()

def test_create_and_get_calendar_event(client):
    # イベントの登録
    event_data = {
        "title": "週次振り返り",
        "description": "Life-OSの進捗と目標の整合性チェック",
        "start_time": "2026-05-18T10:00:00",
        "end_time": "2026-05-18T11:00:00",
        "is_completed": False
    }
    
    response = client.post("/api/v1/calendar/", json=event_data)
    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "週次振り返り"
    assert data["id"] is not None
    assert data["user_id"] == 1
    assert data["is_completed"] is False

    # イベントの取得
    get_response = client.get("/api/v1/calendar/")
    assert get_response.status_code == 200
    events = get_response.json()
    assert len(events) == 1
    assert events[0]["title"] == "週次振り返り"

    # イベントのステータス反転 (PATCH)
    event_id = data["id"]
    patch_response = client.patch(f"/api/v1/calendar/{event_id}")
    assert patch_response.status_code == 200
    patched_data = patch_response.json()
    assert patched_data["is_completed"] is True

    # イベントの削除 (DELETE)
    delete_response = client.delete(f"/api/v1/calendar/{event_id}")
    assert delete_response.status_code == 204

def test_create_and_get_routines(client):
    routine_payload = {
        "title": "朝のジム",
        "target_hour": 6,
        "is_completed_today": False,
        "streak_days": 0
    }
    response = client.post("/api/v1/calendar/routines", json=routine_payload)
    assert response.status_code == 200
    res_data = response.json()
    assert res_data["title"] == "朝のジム"
    assert res_data["target_hour"] == 6

    # ルーティンの取得
    get_res = client.get("/api/v1/calendar/routines")
    assert get_res.status_code == 200
    routines = get_res.json()
    assert len(routines) == 1
    assert routines[0]["title"] == "朝のジム"
