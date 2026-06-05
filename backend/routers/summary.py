from fastapi import APIRouter, Depends
from sqlmodel import Session, select, func
from database import get_session
from models import Health, Vision, SelfInvestment, DailyInsight, CalendarEvent, KakeiboBudget, KakeiboTransaction
from datetime import datetime
from services.ai_service import ask_strategy_ai
from dependencies import get_current_user_id
import calendar

router = APIRouter()

@router.get("/summary")
async def get_dashboard_summary(
    session: Session = Depends(get_session),
    user_id: int = Depends(get_current_user_id)
):
    # 1. 各種最新データの取得（データベースへの問い合わせを1回に集約）
    latest_health = session.exec(select(Health).order_by(Health.recorded_at.desc())).first()
    latest_vision = session.exec(select(Vision).where(Vision.user_id == user_id).order_by(Vision.recorded_at.desc())).first()
    latest_insight = session.exec(select(DailyInsight).order_by(DailyInsight.recorded_at.desc())).first()
    latest_invest = session.exec(select(SelfInvestment).order_by(SelfInvestment.recorded_at.desc())).first()
    latest_event = session.exec(select(CalendarEvent).where(CalendarEvent.user_id == user_id).order_by(CalendarEvent.start_time.desc())).first()

    # --- 1. 時間の経過（ベース進捗）の動的計算 ---
    if latest_vision and latest_vision.start_date and latest_vision.target_date:
        START_DATE = latest_vision.start_date
        TARGET_DATE = latest_vision.target_date
    else:
        START_DATE = datetime(2024, 4, 1)
        TARGET_DATE = datetime(2028, 4, 1)
    
    now = datetime.now()
    
    total_sec = (TARGET_DATE - START_DATE).total_seconds()
    if total_sec > 0:
        elapsed_sec = (now - START_DATE).total_seconds()
        theoretical_progress = max(0.0, min((elapsed_sec / total_sec) * 100, 100.0))
    else:
        theoretical_progress = 100.0

    remaining_days = max(0, (TARGET_DATE - now).days)

    # 現目標期間内（START_DATE以降）の完了タスク数の集計
    completed_tasks_statement = (
        select(func.count(CalendarEvent.id))
        .where(CalendarEvent.user_id == user_id)
        .where(CalendarEvent.is_completed == True)
        .where(CalendarEvent.start_time >= START_DATE)
    )
    completed_tasks = session.exec(completed_tasks_statement).one() or 0
    task_progress = completed_tasks * 0.001

    # --- 2. 自己超越（現目標期間内努力の集計） --- 
    bonus_statement = (
        select(func.sum(SelfInvestment.impact_score))
        .where(SelfInvestment.recorded_at >= START_DATE)
    )
    bonus_progress = session.exec(bonus_statement).one() or 0.0

    actual_progress = theoretical_progress + bonus_progress + task_progress
    delta = actual_progress - theoretical_progress

    # --- 3. 家計簿サマリーの計算 ---
    current_month_str = now.strftime("%Y-%m")
    budget_stmt = select(KakeiboBudget).where(KakeiboBudget.month == current_month_str)
    budget_record = session.exec(budget_stmt).first()
    monthly_budget = budget_record.amount if budget_record else 100000

    start_of_month = datetime(now.year, now.month, 1)
    if now.month == 12:
        end_of_month = datetime(now.year + 1, 1, 1)
    else:
        end_of_month = datetime(now.year, now.month + 1, 1)

    tx_stmt = select(func.sum(KakeiboTransaction.amount)).where(
        KakeiboTransaction.recorded_at >= start_of_month,
        KakeiboTransaction.recorded_at < end_of_month
    )
    total_spent = session.exec(tx_stmt).one() or 0
    remaining_budget = monthly_budget - total_spent

    days_in_month = calendar.monthrange(now.year, now.month)[1]
    elapsed_days = now.day
    elapsed_ratio = elapsed_days / days_in_month
    spent_ratio = total_spent / monthly_budget if monthly_budget > 0 else 0
    kakeibo_status = "順調！" if spent_ratio <= elapsed_ratio else "要警戒！"

    kakeibo_summary = {
        "monthly_budget": monthly_budget,
        "total_spent": total_spent,
        "remaining_budget": remaining_budget,
        "status": kakeibo_status
    }

    # 4. AIへのコンテキスト文字列を作成
    context = f"""
    - 健康: {latest_health.note if latest_health else "未入力"}
    - 睡眠スコア: {latest_health.sleep_score if latest_health and latest_health.sleep_score else "未入力"}
    - 目標: {latest_vision.content if latest_vision else "未設定"}
    - 直近の自己投資: {latest_invest.activity_name if latest_invest else "なし"}
    - 直近の気づき: {latest_insight.content if latest_insight else "なし"}
    - 完了タスク: {latest_event.title if latest_event else "未達成"}
    """
    past_learning = latest_insight.content if latest_insight else "特になし"

    ai_mission = await ask_strategy_ai(context, delta, past_learning)

    return {
        "success": True,
        "data": {
            "the_one_thing": ai_mission,
            "latest_health": latest_health,
            "latest_vision": latest_vision,
            "latest_insight": latest_insight,
            "kakeibo_summary": kakeibo_summary,
            "progress": round(actual_progress, 4),
            "theoretical_progress": round(theoretical_progress, 4),
            "remaining_days": remaining_days,
            "delta": round(delta, 4),
        }
    }