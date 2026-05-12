from fastapi import APIRouter, Depends
from sqlmodel import Session, select, func
from database import get_session
from models import Health, Vision, SelfInvestment, DailyInsight
from datetime import datetime
from services.ai_service import ask_strategy_ai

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
    base_progress = (elapsed_duration / total_duration) * 100 
    base_progress = max(0, min(base_progress, 100))

    statement = select(func.sum(SelfInvestment.impact_score))
    bonus_progress = session.exec(statement).one() or 0.0

    actual_progress = base_progress + bonus_progress

    # 最新の気づきを、記録時間の降順（新しい順）で1件取得
    insight_statement = select(DailyInsight).order_by(DailyInsight.recorded_at.desc())
    latest_insight = session.exec(insight_statement).first()

    # 1. 各テーブルから最新の1件を取得（完全性の担保）
    health = session.exec(select(Health).order_by(Health.recorded_at.desc())).first()
    vision = session.exec(select(Vision).order_by(Vision.recorded_at.desc())).first()
    invest = session.exec(select(SelfInvestment).order_by(SelfInvestment.recorded_at.desc())).first()
    insight = session.exec(select(DailyInsight).order_by(DailyInsight.recorded_at.desc())).first()

    # 2. AIへのコンテキスト文字列を作成
    context = f"""
    - 健康: {health.note if health else "未入力"}
    - 目標: {vision.content if vision else "未設定"}
    - 直近の自己投資: {invest.activity_name if invest else "なし"}
    - 直近の気づき: {insight.content if insight else "なし"}
    """

    # 3. AIにアドバイスを求める
    ai_mission = await ask_strategy_ai(context)

    return {
        "success": True,
        "data": {
            "the_one_thing": ai_mission,
            "latest_health": latest_health,
            "latest_vision": latest_vision,
            "latest_insight": latest_insight,
            "progress": round(actual_progress, 4),  # 小数点以下4桁まで表示
            "base_progress": round(base_progress, 4),  # 小数点以下4桁まで表示
            "bonus_progress": round(bonus_progress, 4),  # 小数点以下4桁まで表示
            "remaining_days": (TARGET_DATE - now).days,
        }
    }