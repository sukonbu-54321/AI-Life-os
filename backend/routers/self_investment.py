from fastapi import APIRouter, Depends, HTTPException
# pyrefly: ignore [missing-import]
from sqlmodel import Session
from database import get_session
from models import SelfInvestment, SelfInvestmentCreate

router = APIRouter()

@router.post("/self-investment")
async def log_investment(data: SelfInvestmentCreate, session: Session = Depends(get_session)):
    try:
        # 【完全性(Integrity)】ビジネスロジック（インパクト計算）をバックエンドに集約。
        # クライアントからの不正な値の入力を防ぎ、信頼できる進捗データを担保する。
        minutes = data.duration_minutes
        calculated_score = (minutes / 60) * 0.001  # 1時間で0.001%ブースト（計算式は調整可能）

        db_Self = SelfInvestment(
            **data.model_dump(),
            impact_score=calculated_score
        )
        session.add(db_Self)
        # 【完全性(Integrity)】エラー発生時は自動ロールバックされ、中途半端なデータがDBに残るのを防ぐ。
        session.commit()
        session.refresh(db_Self)

        return {"success": True, "data": data}
    except Exception as e:
        print(f"SelfInvestment Save Error: {e}")
        raise HTTPException(status_code=500, detail="記録の保存に失敗しました。")