from fastapi import APIRouter, Depends, HTTPException, status
# pyrefly: ignore [missing-import]
from sqlmodel import Session
from database import get_session
from models import Vision, VisionCreate
from dependencies import get_current_user_id
from datetime import datetime

router = APIRouter()

# 【保守性(Maintainability)】DI(Dependency Injection)を採用。DB接続を注入することで、テストの自動化やセッション管理の共通化を実現。
@router.post("/vision")
async def record_vision(
    vision_data: VisionCreate, 
    session: Session = Depends(get_session),
    user_id: int = Depends(get_current_user_id)
):
    # 【完全性(Integrity)】目標日付（target_date）の必須バリデーション
    if not vision_data.target_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail="目標日付を選択してください。"
        )

    try:
        # 1. VisionCreate(入力用) を Vision(保存用) に変換する 
        db_vision = Vision.model_validate(vision_data)
        
        # マルチユーザー対応
        db_vision.user_id = user_id
        
        # 開始日のデフォルト補完とタイムゾーン正規化 (naive datetime に統一)
        if not db_vision.start_date:
            db_vision.start_date = datetime.now()
        elif db_vision.start_date.tzinfo is not None:
            db_vision.start_date = db_vision.start_date.replace(tzinfo=None)

        if db_vision.target_date and db_vision.target_date.tzinfo is not None:
            db_vision.target_date = db_vision.target_date.replace(tzinfo=None)
        
        session.add(db_vision)
        # 【完全性(Integrity)】database.py側の共通ロジックにより、例外発生時は自動ロールバック。不完全な保存を防ぐ。
        session.commit()
        session.refresh(db_vision)
        
        return {"success": True, "data": db_vision}
    except Exception as e:
        # 万が一のエラー時も 500 エラーとして安全に返却し可用性を維持します [cite: 675]
        session.rollback()
        print(f"Vision Save Error: {e}")
        raise HTTPException(status_code=500, detail="目標の保存に失敗しました。")