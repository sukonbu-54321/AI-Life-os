from fastapi import APIRouter, Depends, HTTPException
# pyrefly: ignore [missing-import]
from sqlmodel import Session
from database import get_session
from models import Health, HealthCreate
from services.health_service import generate_action_recommendation

router = APIRouter()

@router.post("/health")
async def record_health(health_data: HealthCreate, session: Session = Depends(get_session)):
    try:
        db_health = Health.model_validate(health_data)
        session.add(db_health)
        # 【完全性(Integrity)】トランザクションを確定。database.py側の共通処理により、エラー時の不整合を徹底排除。
        session.commit()
        session.refresh(db_health)

        return {"success": True, "data": db_health}
    except Exception as e:
        print(f"Health Save Error: {e}")
        raise HTTPException(status_code=500, detail="健康記録の保存に失敗しました。")
