from fastapi import APIRouter
from schemas.vision import VisionCreate
from services.storage_service import save_to_json
from datetime import datetime

router = APIRouter()

@router.post("/vision")
async def record_vision(vision_data: VisionCreate):
    # 保存用のデータを作成（現在時刻を追加）
    record = vision_data.model_dump()
    record["recorded_at"] = datetime.now().isoformat()

    # ★JSONファイルに保存！
    save_to_json("vision.json", record)

    return {
        "success": True,
        "data": record,
        "error": None
    }