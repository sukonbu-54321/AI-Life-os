from fastapi import APIRouter, Depends
from sqlmodel import Session
from database import get_session
from models import Health
from services.health_service import generate_action_recommendation

router = APIRouter()

@router.post("/health")
async def record_health(
    health_data: Health, # schemas ではなく models の Health を使う
    session: Session = Depends(get_session) # DBセッションを注入
):
    # 1. DBにレコードを追加
    # health_data はすでに SQLModel クラスなので、そのまま add できる
    session.add(health_data)
    session.commit() # 確定
    session.refresh(health_data)  # IDなどを最新状態に更新

    # 2. 脳みそを回して提案を生成する
    recommendation = generate_action_recommendation(health_data)

    # 3. 画面に結果と一緒に提案を返す
    return {
        "success": True,
        "data": {
            "record": health_data,
            "recommendation": recommendation
        },
        "error": None
    }