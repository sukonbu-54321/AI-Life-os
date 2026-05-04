# backend/routers/health.py
from fastapi import APIRouter
from schemas.health import HealthCreate
from services.storage_service import save_to_json 
from services.health_service import generate_action_recommendation
from datetime import datetime

router = APIRouter()

@router.post("/health")
async def record_health(health_data: HealthCreate):
    # 保存用のデータを作成（現在時刻を追加）
    record = health_data.model_dump()
    record["recorded_at"] = datetime.now().isoformat()

    # 1. データを保存する
    save_to_json("health.json", record)

    # 2. 脳みそを回して提案を生成する
    recommendation = generate_action_recommendation(health_data)

    # 3. 画面に結果と一緒に提案を返す
    return {
        "success": True,
        "data": {
            "record": record,
            "recommendation": recommendation
        },
        "error": None
    }