from fastapi import APIRouter, Depends
# pyrefly: ignore [missing-import]
from sqlmodel import Session, select, func
from database import get_session
from models import Health, Vision, SelfInvestment, DailyInsight
from datetime import datetime
from services.ai_service import ask_strategy_ai

router = APIRouter()

# 【保守性(Maintainability)】複数のデータを統合して返却するBFF(Backend For Frontend)パターン。フロントとの通信回数を削減し効率化。
@router.get("/summary")
async def get_dashboard_summary(session: Session = Depends(get_session)):
    # 1. 最新の健康状態を取得
    health_statement = select(Health).order_by(Health.recorded_at.desc())
    latest_health = session.exec(health_statement).first()

    # 2. 最新の目標（Vision）を取得
    vision_statement = select(Vision).order_by(Vision.recorded_at.desc())
    latest_vision = session.exec(vision_statement).first()

    # --- 1. 時間の経過（ベース進捗）の計算 ---
    START_DATE = datetime(2024, 4, 1)
    TARGET_DATE = datetime(2028, 4, 1)
    now = datetime.now()
    
    total_sec = (TARGET_DATE - START_DATE).total_seconds()
    elapsed_sec = (now - START_DATE).total_seconds()
    
    # 理論上の進捗率（生きているだけで進む時間）
    theoretical_progress = max(0.0, min((elapsed_sec / total_sec) * 100, 100.0))
    remaining_days = (TARGET_DATE - now).days

    # --- 2. 自己超越（努力の集計） --- 
    # 全自己投資の impact_score を合計（完全性の担保）
    bonus_statement = select(func.sum(SelfInvestment.impact_score))
    bonus_progress = session.exec(bonus_statement).one() or 0.0

    # 【完全性(Integrity)】「時間の経過」と「努力（インパクト）」を数値化して突き合わせ、客観的な進捗状況を担保。
    actual_progress = theoretical_progress + bonus_progress
    delta = actual_progress - theoretical_progress
    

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
    past_learning = insight.content if insight else "特になし"

    # AI に delta と過去の学びを渡して助言を生成
    ai_mission = await ask_strategy_ai(context, delta, past_learning)

    return {
        "success": True,
        "data": {
            "the_one_thing": ai_mission,
            "latest_health": latest_health,
            "latest_vision": latest_vision,
            "latest_insight": latest_insight,
            "progress": round(actual_progress, 4),  # 小数点以下4桁まで表示
            "theoretical_progress": round(theoretical_progress, 4),  # 小数点以下4桁まで表示
            "remaining_days": remaining_days,
            "delta": round(delta, 4),
        }
    }