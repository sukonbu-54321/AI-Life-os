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
        session.commit()
        session.refresh(db_health)

        # 1. 行動提案の生成
        recommendation = generate_action_recommendation(health_data)

        # 2. 朝活連動ロジック (可用性・拡張性ハック)
        # 朝活の記録があれば、自動的に「自己投資」へ努力スコアを記録し進捗を回す
        if db_health.morning_activity and db_health.morning_activity.strip():
            activity = db_health.morning_activity.strip()
            
            # カテゴリの簡易判定
            category = "運動"
            if any(k in activity for k in ["勉強", "読書", "資格", "開発", "コード", "学習", "本"]):
                category = "学習"
            elif not any(k in activity for k in ["ジム", "走", "ラン", "運動", "トレ", "ワークアウト"]):
                category = "開発" # デフォルト

            from models import SelfInvestment
            linkage_invest = SelfInvestment(
                activity_name=f"朝活連動: {activity}",
                duration_minutes=60,
                category=category,
                impact_score=0.001, # 1時間相当のブースト値 0.001%
                recorded_at=db_health.recorded_at
            )
            session.add(linkage_invest)
            session.commit()

        return {
            "success": True,
            "data": {
                "id": db_health.id,
                "excellent": db_health.excellent,
                "good": db_health.good,
                "bad": db_health.bad,
                "note": db_health.note,
                "sleep_score": db_health.sleep_score,
                "sleep_note": db_health.sleep_note,
                "morning_activity": db_health.morning_activity,
                "recorded_at": db_health.recorded_at.isoformat() if db_health.recorded_at else None,
                "recommendation": recommendation
            }
        }
    except Exception as e:
        print(f"Health Save Error: {e}")
        raise HTTPException(status_code=500, detail=f"健康記録の保存に失敗しました。詳細: {str(e)}")

