from fastapi import APIRouter, Depends
from sqlmodel import Session
from database import get_session
from models import Vision

router = APIRouter()

@router.post("/vision")
async def record_vision(
    vision_data: Vision, # schemas ではなく models の Vision を使う
    session: Session = Depends(get_session) # DBセッションを注入
):
    # 1. DBにレコードを追加
    session.add(vision_data)
    session.commit()
    session.refresh(vision_data)

    return {
        "success": True,
        "data": vision_data,
        "error": None
    }