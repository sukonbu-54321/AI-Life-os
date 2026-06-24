from fastapi import APIRouter, Depends
from sqlmodel import Session, select, func
from database import get_session
from models import (
    Vision, KakeiboBudget, KakeiboTransaction, 
    ThoughtsLog, StudyPDCALog, FiveAssetsLog, LifeStatusLog
)
from datetime import datetime, timedelta, date
from typing import Optional
from services.ai_service import ask_strategy_ai
from dependencies import get_current_user_id
import calendar
import httpx
import asyncio

router = APIRouter()

# タイムアウト設定 (3.0秒に最適化して可用性を担保)
TIMEOUT = 3.0

# Spoke Calendar API からイベントを取得するヘルパー関数
async def fetch_spoke_calendar_events(client: httpx.AsyncClient, start_date: str) -> list:
    try:
        url = f"http://127.0.0.1:8002/api/v1/calendar?start_date={start_date}"
        res = await client.get(url, timeout=TIMEOUT)
        if res.status_code == 200:
            data = res.json()
            return data if isinstance(data, list) else data.get("data", [])
    except Exception as e:
        print(f"Spoke Calendar API Fetch Error: {e}")
    return []

async def fetch_latest_health(client: httpx.AsyncClient) -> Optional[dict]:
    try:
        url = "http://127.0.0.1:8006/api/v1/status/history?limit=1"
        res = await client.get(url, timeout=TIMEOUT)
        if res.status_code == 200:
            res_data = res.json()
            history = res_data.get("data", [])
            if history:
                return history[0]
    except Exception as e:
        print(f"Spoke Health API Fetch Error: {e}")
    return None

async def fetch_latest_pdca(client: httpx.AsyncClient) -> Optional[dict]:
    try:
        url = "http://127.0.0.1:8004/api/v1/pdca/history?limit=1"
        res = await client.get(url, timeout=TIMEOUT)
        if res.status_code == 200:
            res_data = res.json()
            history = res_data.get("data", [])
            if history:
                return history[0]
    except Exception as e:
        print(f"Spoke Study API Fetch Error: {e}")
    return None

async def fetch_total_pomodoros(client: httpx.AsyncClient, start_date: str) -> int:
    try:
        url = f"http://127.0.0.1:8004/api/v1/pdca/total-pomodoros?start_date={start_date}"
        res = await client.get(url, timeout=TIMEOUT)
        if res.status_code == 200:
            res_data = res.json()
            return res_data.get("total", 0)
    except Exception as e:
        print(f"Spoke Study Total Pomodoros Error: {e}")
    return 0

async def fetch_latest_insight(client: httpx.AsyncClient) -> Optional[dict]:
    try:
        url = "http://127.0.0.1:8003/api/v1/thought/documents"
        res = await client.get(url, timeout=TIMEOUT)
        if res.status_code == 200:
            res_data = res.json()
            docs = res_data.get("data", [])
            insights = [d for d in docs if d.get("category") == "insight"]
            if insights:
                return insights[0]
    except Exception as e:
        print(f"Spoke Think API Fetch Error: {e}")
    return None

async def fetch_recent_thoughts(client: httpx.AsyncClient, days: int = 3) -> list:
    try:
        url = "http://127.0.0.1:8003/api/v1/thought/documents"
        res = await client.get(url, timeout=TIMEOUT)
        if res.status_code == 200:
            res_data = res.json()
            docs = res_data.get("data", [])
            three_days_ago = (datetime.now() - timedelta(days=days)).date()
            recent = []
            for d in docs:
                d_date_str = d.get("date")
                if d_date_str:
                    try:
                        d_date = date.fromisoformat(d_date_str.split("T")[0])
                        if d_date >= three_days_ago:
                            recent.append(d)
                    except ValueError:
                        pass
            return recent
    except Exception as e:
        print(f"Spoke Think Recent Thoughts Error: {e}")
    return []

async def fetch_latest_finance(client: httpx.AsyncClient) -> Optional[dict]:
    try:
        url = "http://127.0.0.1:8005/api/v1/kakeibo/finance/history?limit=1"
        res = await client.get(url, timeout=TIMEOUT)
        if res.status_code == 200:
            res_data = res.json()
            history = res_data.get("data", [])
            if history:
                return history[0]
    except Exception as e:
        print(f"Spoke Kakeibo Finance Fetch Error: {e}")
    return None

async def fetch_recent_finance(client: httpx.AsyncClient, days: int = 3) -> list:
    try:
        url = "http://127.0.0.1:8005/api/v1/kakeibo/finance/history?limit=50"
        res = await client.get(url, timeout=TIMEOUT)
        if res.status_code == 200:
            res_data = res.json()
            history = res_data.get("data", [])
            three_days_ago = (datetime.now() - timedelta(days=days)).date()
            recent = []
            for item in history:
                item_date_str = item.get("date")
                if item_date_str:
                    try:
                        item_date = date.fromisoformat(item_date_str.split("T")[0])
                        if item_date >= three_days_ago:
                            recent.append(item)
                    except ValueError:
                        pass
            return recent
    except Exception as e:
        print(f"Spoke Kakeibo Recent Finance Error: {e}")
    return []

async def fetch_kakeibo_summary(client: httpx.AsyncClient) -> dict:
    try:
        url = "http://127.0.0.1:8005/api/v1/kakeibo/summary"
        res = await client.get(url, timeout=TIMEOUT)
        if res.status_code == 200:
            res_data = res.json()
            return res_data.get("data", {})
    except Exception as e:
        print(f"Spoke Kakeibo Summary Fetch Error: {e}")
    return {
        "monthly_budget": 100000,
        "total_spent": 0,
        "remaining_budget": 100000,
        "status": "取得失敗",
        "free_defense_balance": 54000,
        "survival_runway": 5.4
    }

@router.get("/summary")
async def get_dashboard_summary(
    session: Session = Depends(get_session),
    user_id: int = Depends(get_current_user_id)
):
    # Vision目標データの取得 (Hubで管理)
    latest_vision = session.exec(select(Vision).where(Vision.user_id == user_id).order_by(Vision.recorded_at.desc())).first()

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

    # 2. 各個別スポークから最新のログデータを「並行」且つ「単一クライアント」で非同期取得
    async with httpx.AsyncClient() as client:
        tasks = [
            fetch_latest_health(client),
            fetch_latest_pdca(client),
            fetch_latest_insight(client),
            fetch_latest_finance(client),
            fetch_spoke_calendar_events(client, START_DATE.strftime("%Y-%m-%d")),
            fetch_total_pomodoros(client, START_DATE.strftime("%Y-%m-%d")),
            fetch_recent_finance(client, days=3),
            fetch_recent_thoughts(client, days=3),
            fetch_kakeibo_summary(client)
        ]
        
        # asyncio.gatherで並行実行
        (
            latest_health,
            latest_pdca,
            latest_insight,
            latest_finance,
            calendar_events,
            total_pomodoros,
            recent_finances,
            recent_thoughts,
            kakeibo_summary
        ) = await asyncio.gather(*tasks)

    # --- 3. Spoke Calendar API経由でのイベント取得・進捗計算 ---
    completed_tasks = sum(1 for e in calendar_events if e.get("is_completed", False))
    task_progress = completed_tasks * 0.001

    latest_event_title = "未達成"
    if calendar_events:
        sorted_events = sorted(calendar_events, key=lambda x: x.get("start_time", ""), reverse=True)
        if sorted_events:
            latest_event_title = sorted_events[0].get("title", "未達成")

    # 自己超越（PDCAポモドーロ総数の集計）によるボーナス進捗
    # 1ポモドーロ完了あたり 0.01% 進捗率アップ
    bonus_progress = total_pomodoros * 0.01

    actual_progress = theoretical_progress + bonus_progress + task_progress
    delta = actual_progress - theoretical_progress

    # --- 4. 脳バフ状態の計算 ---
    brain_buff = False
    if latest_health:
        sleep_hours = latest_health.get("sleep_hours", 0.0)
        water_intake = latest_health.get("water_intake", 0.0)
        meal_quality = latest_health.get("meal_quality", "")
        brain_buff = (
            sleep_hours >= 7.0 and 
            water_intake >= 2.0 and 
            meal_quality == "clean"
        )

    # --- 5. 5つの力・防衛認知デバッグアラートの相関チェック ---
    debug_alert = None
    # 直近3日間のノイズ支出を合計
    recent_noise_sum = sum(f.get("noise_expense", 0) for f in recent_finances)

    if recent_noise_sum >= 2000:
        # 同時期の思考整理（thoughts_logs）から焦りやストレス等の記述を検索
        stress_keywords = ["焦", "不安", "ストレス", "他人", "比較", "疲", "しんどい", "眠れない"]
        has_stress_log = any(
            any(kw in t.get("content", "") for kw in stress_keywords) for t in recent_thoughts
        )
        if has_stress_log:
            debug_alert = "すこんぶさん、お金を『貯める力』にバグが発生中だよ。睡眠不足から脳内ノイズにジャックされてノイズ食や無駄遣いが増えている形跡があるから、今日はLaFerrariの速度を一度緩めて早く寝よう！"

    # --- 6. AIへのコンテキスト文字列の生成 ---
    context = f"""
    - 健康睡眠時間: {latest_health.get('sleep_hours') if latest_health else "未入力"}
    - 食事クオリティ: {latest_health.get('meal_quality') if latest_health else "未入力"}
    - 目標: {latest_vision.content if latest_vision else "未設定"}
    - 直近のPDCA課題: {latest_pdca.get('plan_task') if latest_pdca else "なし"} (ポモドーロ: {latest_pdca.get('pomodoro_count', 0) if latest_pdca else 0}回)
    - 直近の気づき: {latest_insight.get('content') if latest_insight else "なし"}
    - 完了タスク: {latest_event_title}
    """
    past_learning = latest_insight.get('content') if latest_insight else "特になし"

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
            "brain_buff": brain_buff,
            "debug_alert": debug_alert
        }
    }