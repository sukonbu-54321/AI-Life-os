from fastapi import APIRouter
from schemas.vision import VisionCreate

router = APIRouter()

@router.post("/vision")
async def record_vision(vision_data: VisionCreate):
    # こちらも今はDB保存せず、共通フォーマットで送り返すモック動作
    return {
        "success": True,
        "data": vision_data,
        "error": None
    }