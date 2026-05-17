from fastapi import APIRouter, Depends, HTTPException
# pyrefly: ignore [missing-import]
from sqlmodel import Session
from database import get_session
from models import Vision, VisionCreate

router = APIRouter()

# 【保守性(Maintainability)】DI(Dependency Injection)を採用。DB接続を注入することで、テストの自動化やセッション管理の共通化を実現。
@router.post("/vision")
async def record_vision(vision_data: VisionCreate, session: Session = Depends(get_session)):
    try:
        # 1. VisionCreate(入力用) を Vision(保存用) に変換する 
        # IDや日付はバックエンド側で自動補完されるため、データの完全性が保たれます [cite: 675]
        db_vision = Vision.model_validate(vision_data)
        
        session.add(db_vision)
        # 【完全性(Integrity)】database.py側の共通ロジックにより、例外発生時は自動ロールバック。不完全な保存を防ぐ。
        session.commit()
        session.refresh(db_vision)
        
        return {"success": True, "data": db_vision}
    except Exception as e:
        # 万が一のエラー時も 500 エラーとして安全に返却し可用性を維持します [cite: 675]
        print(f"Vision Save Error: {e}")
        raise HTTPException(status_code=500, detail="目標の保存に失敗しました。")