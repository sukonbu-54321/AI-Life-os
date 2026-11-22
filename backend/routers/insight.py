from fastapi import APIRouter, Depends, HTTPException
# pyrefly: ignore [missing-import]
from sqlmodel import Session
from database import get_session
from models import DailyInsight, DailyInsightCreate
from dependencies import get_current_user_id
router = APIRouter()

@router.post("/insight")
async def record_insight(data: DailyInsightCreate, session: Session = Depends(get_session),user_id: int = Depends(get_current_user_id)):
  try:
    db_data = DailyInsight.model_validate(data)
    db_data.user_id = user_id
    session.add(db_data)
    # 【完全性(Integrity)】一連の保存操作をアトミックに管理。エラー時は自動ロールバックによりデータ整合性を維持。
    session.commit()
    session.refresh(db_data)

    return {"success": True, "data": db_data}
  except Exception as e:
    session.rollback()
    print(f"DailyInsight Save Error: {e}")
    raise HTTPException(status_code=500, detail="気づきの保存に失敗しました。")