from fastapi import APIRouter, Depends
from sqlmodel import Session, select
from database import get_session
from models import Health, Vision
from datetime import datetime

START_DATE = datetime(2024, 4, 1)
TARGET_DATE = datetime(2028, 4, 1)  # 目標達成日（例：2028年4月1日）

router = APIRouter()

@router.get("/summary")
async def get_dashboard_summary(session: Session = Depends(get_session)):
    # 1. 最新の健康状態を取得
    health_statement = select(Health).order_by(Health.recorded_at.desc())
    latest_health = session.exec(health_statement).first()

    # 2. 最新の目標（Vision）を取得
    vision_statement = select(Vision).order_by(Vision.recorded_at.desc())
    latest_vision = session.exec(vision_statement).first()

    # 3. 目標達成率を計算（例：2028年4月1日を100%とする計算）
    # ※ロジックは後で詳細に詰められますが、まずは仮の計算
    now = datetime.now()
    total_duration = (TARGET_DATE - START_DATE).total_seconds()
    elapsed_duration = (now - START_DATE).total_seconds()

    # 0.00% 〜 100.00% の範囲に収める
    progress = (elapsed_duration / total_duration) * 100 
    progress = max(0, min(progress, 100))

    return {
        "success": True,
        "data": {
            "latest_health": latest_health,
            "latest_vision": latest_vision,
            "progress": round(progress, 4),  # 小数点以下4桁まで表示
            "remaining_days": (TARGET_DATE - now).days,
            "the_one_thing": latest_vision.content if latest_vision else "目標未設定"
        }
    }