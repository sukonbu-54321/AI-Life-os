# backend/routers/health.py
from fastapi import APIRouter
from schemas.health import HealthCreate

# 受付窓口のインスタンスを作成
router = APIRouter()

# POSTメソッドでデータを受け取る窓口
@router.post("/health")
async def record_health(health_data: HealthCreate):
    # 今はDBがないので、SOPで決めた「共通フォーマット」でそのまま送り返す（モック動作）
    return {
        "success": True,
        "data": health_data,
        "error": None
    }