from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select
from database import get_session
from models import Health, HealthCreate, LifeStatusLog, LifeStatusLogCreate, SelfInvestment
from services.health_service import generate_action_recommendation
from pydantic import BaseModel
from datetime import date, datetime
import base64
from typing import Optional, List

router = APIRouter(tags=["Health & Status"])

@router.post("/health")
async def record_health(health_data: HealthCreate, session: Session = Depends(get_session)):
    try:
        db_health = Health.model_validate(health_data)
        session.add(db_health)
        session.commit()
        session.refresh(db_health)

        recommendation = generate_action_recommendation(health_data)

        if db_health.morning_activity and db_health.morning_activity.strip():
            activity = db_health.morning_activity.strip()
            category = "運動"
            if any(k in activity for k in ["勉強", "読書", "資格", "開発", "コード", "学習", "本"]):
                category = "学習"
            elif not any(k in activity for k in ["ジム", "走", "ラン", "運動", "トレ", "ワークアウト"]):
                category = "開発"

            linkage_invest = SelfInvestment(
                activity_name=f"朝活連動: {activity}",
                duration_minutes=60,
                category=category,
                impact_score=0.001,
                recorded_at=db_health.recorded_at
            )
            session.add(linkage_invest)
            session.commit()

        today = date.today()
        stmt = select(LifeStatusLog).where(LifeStatusLog.user_id == "1", LifeStatusLog.date == today)
        db_status = session.exec(stmt).first()
        
        sleep_h = float(health_data.sleep_score / 10) if (health_data.sleep_score is not None) else 7.0
        
        if db_status:
            db_status.sleep_hours = sleep_h
            if health_data.morning_activity:
                db_status.exercise_minutes = max(db_status.exercise_minutes, 30)
            session.add(db_status)
        else:
            db_status = LifeStatusLog(
                user_id="1",
                date=today,
                sleep_hours=sleep_h,
                water_intake=2.0,
                exercise_minutes=30 if health_data.morning_activity else 0,
                meal_quality="normal"
            )
            session.add(db_status)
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
        session.rollback()
        print(f"Health Save Error: {e}")
        raise HTTPException(status_code=500, detail=f"健康記録の保存に失敗しました。詳細: {str(e)}")

class LifeStatusLogUpload(BaseModel):
    user_id: str = "1"
    date: date
    sleep_hours: float
    water_intake: float
    exercise_minutes: int
    meal_quality: str
    daily_image: Optional[str] = None  # Base64

@router.post("/status", status_code=status.HTTP_201_CREATED)
async def upsert_life_status(data: LifeStatusLogUpload, session: Session = Depends(get_session)):
    try:
        image_bytes = None
        if data.daily_image:
            b64_str = data.daily_image
            if "," in b64_str:
                b64_str = b64_str.split(",")[1]
            image_bytes = base64.b64decode(b64_str)
            
            if len(image_bytes) > 150 * 1024:
                raise HTTPException(status_code=400, detail="画像のファイルサイズは150KB以下に制限されています。")

        stmt = select(LifeStatusLog).where(
            LifeStatusLog.user_id == data.user_id,
            LifeStatusLog.date == data.date
        )
        db_status = session.exec(stmt).first()

        if db_status:
            db_status.sleep_hours = data.sleep_hours
            db_status.water_intake = data.water_intake
            db_status.exercise_minutes = data.exercise_minutes
            db_status.meal_quality = data.meal_quality
            if image_bytes is not None:
                db_status.daily_image = image_bytes
            session.add(db_status)
        else:
            db_status = LifeStatusLog(
                user_id=data.user_id,
                date=data.date,
                sleep_hours=data.sleep_hours,
                water_intake=data.water_intake,
                exercise_minutes=data.exercise_minutes,
                meal_quality=data.meal_quality,
                daily_image=image_bytes
            )
            session.add(db_status)

        session.commit()
        session.refresh(db_status)

        brain_buff = (
            db_status.sleep_hours >= 7.0 and 
            db_status.water_intake >= 2.0 and 
            db_status.meal_quality == "clean"
        )

        return {
            "success": True, 
            "data": {
                "id": db_status.id,
                "date": db_status.date.isoformat(),
                "sleep_hours": db_status.sleep_hours,
                "water_intake": db_status.water_intake,
                "exercise_minutes": db_status.exercise_minutes,
                "meal_quality": db_status.meal_quality,
                "has_image": db_status.daily_image is not None,
                "brain_buff": brain_buff
            }
        }
    except HTTPException as he:
        raise he
    except Exception as e:
        session.rollback()
        print(f"LifeStatus Upsert Error: {e}")
        raise HTTPException(status_code=500, detail=f"ライフログの保存に失敗しました。詳細: {str(e)}")

@router.get("/status/image/{log_id}")
async def get_daily_image(log_id: int, session: Session = Depends(get_session)):
    db_status = session.get(LifeStatusLog, log_id)
    if not db_status or not db_status.daily_image:
        raise HTTPException(status_code=404, detail="Image not found")
        
    from fastapi.responses import Response
    return Response(content=db_status.daily_image, media_type="image/jpeg")

@router.get("/status/history")
async def get_status_history(limit: int = 50, session: Session = Depends(get_session)):
    try:
        stmt = select(LifeStatusLog).order_by(LifeStatusLog.date.desc()).limit(limit)
        items = session.exec(stmt).all()
        
        history_list = []
        for item in items:
            history_list.append({
                "id": item.id,
                "user_id": item.user_id,
                "date": item.date.isoformat(),
                "sleep_hours": item.sleep_hours,
                "water_intake": item.water_intake,
                "exercise_minutes": item.exercise_minutes,
                "meal_quality": item.meal_quality,
                "has_image": item.daily_image is not None
            })
        return {"success": True, "data": history_list}
    except Exception as e:
        print(f"Get Status History Error: {e}")
        raise HTTPException(status_code=500, detail="ステータス履歴の取得に失敗しました。")
