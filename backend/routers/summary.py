from fastapi import APIRouter, Depends,Request
from sqlmodel import Session, select, func
from database import get_session
from models import (
    Vision, KakeiboBudget, KakeiboTransaction, 
    ThoughtsLog, StudyPDCALog, FiveAssetsLog, LifeStatusLog,
    CalendarEvent, Routine
)
from datetime import datetime, timedelta, date
from typing import Optional
from services.ai_service import ask_strategy_ai
from services.algorithm_engine import (
    sliding_window_max_window_sum,
    weighted_interval_scheduling_dp,
    bfs_causal_impact,
    dijkstra_optimal_action_path,
)
from dependencies import get_current_user_id, get_current_username
import calendar
import httpx
import asyncio
import socket
import time
from urllib.parse import urlparse

router = APIRouter()

# タイムアウト設定 (3.0秒に最適化して可用性を担保)
TIMEOUT = 3.0

import os
CALENDAR_API_URL = os.getenv("CALENDAR_API_URL", "http://127.0.0.1:8002")
THINK_API_URL = os.getenv("THINK_API_URL", "http://127.0.0.1:8003")
STUDY_API_URL = os.getenv("STUDY_API_URL", "http://127.0.0.1:8004")
KAKEIBO_API_URL = os.getenv("KAKEIBO_API_URL", "http://127.0.0.1:8005")
HEALTH_API_URL = os.getenv("HEALTH_API_URL", "http://127.0.0.1:8006")

# ローカルSpokeポートの到達可否キャッシュ (TTL: 30秒) — 単一Hub構成時の6〜8秒リトライ待機を完全解消
_PORT_REACHABLE_CACHE: dict[tuple[str, int], tuple[bool, float]] = {}
_PORT_CACHE_TTL_SEC = 30.0

def is_local_spoke_reachable(url: str) -> bool:
    parsed = urlparse(url)
    host = parsed.hostname or "127.0.0.1"
    if host not in ("127.0.0.1", "localhost"):
        return True
    port = parsed.port or (443 if parsed.scheme == "https" else 80)
    key = ("127.0.0.1", port)
    now_ts = time.monotonic()
    cached = _PORT_REACHABLE_CACHE.get(key)
    if cached and (now_ts - cached[1]) < _PORT_CACHE_TTL_SEC:
        return cached[0]
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.settimeout(0.05)
            reachable = s.connect_ex(key) == 0
    except Exception:
        reachable = False
    _PORT_REACHABLE_CACHE[key] = (reachable, now_ts)
    return reachable

async def get_with_retry(client: httpx.AsyncClient, url: str, timeout: float = TIMEOUT) -> httpx.Response:
    # AWS Lambda 単一関数稼働時、またはローカル単一Hub構成でSpokeポート未起動時は即座にDBフォールバックへ移行
    if os.getenv("AWS_LAMBDA_FUNCTION_NAME") and "127.0.0.1" in url:
        raise RuntimeError("Skip localhost spoke HTTP call on AWS Lambda")
    if not is_local_spoke_reachable(url):
        raise RuntimeError(f"Skip unreachable local spoke: {url}")

    max_retries = int(os.getenv("API_MAX_RETRIES", "3"))
    retry_delay = float(os.getenv("API_RETRY_DELAY", "0.5"))
    backoff_factor = float(os.getenv("API_BACKOFF_FACTOR", "2.0"))

    current_delay = retry_delay
    for attempt in range(1, max_retries + 1):
        try:
            res = await client.get(url, timeout=timeout)
            if res.status_code < 500:
                return res
            res.raise_for_status()
        except Exception as e:
            if attempt == max_retries:
                raise e
            await asyncio.sleep(current_delay)
            current_delay *= backoff_factor

# Spoke Calendar API からイベントを取得するヘルパー関数
async def fetch_spoke_calendar_events(client: httpx.AsyncClient, start_date: str, end_date: Optional[str] = None) -> list:
    try:
        url = f"{CALENDAR_API_URL}/api/v1/calendar?start_date={start_date}"
        if end_date:
            url += f"&end_date={end_date}"
        res = await get_with_retry(client, url, timeout=TIMEOUT)
        if res.status_code == 200:
            data = res.json()
            return data if isinstance(data, list) else data.get("data", [])
    except Exception as e:
        print(f"Spoke Calendar API Fetch Error: {e}")
    return []

async def fetch_latest_health(client: httpx.AsyncClient) -> Optional[dict]:
    try:
        url = f"{HEALTH_API_URL}/api/v1/status/history?limit=1"
        res = await get_with_retry(client, url, timeout=TIMEOUT)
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
        url = f"{STUDY_API_URL}/api/v1/pdca/history?limit=1"
        res = await get_with_retry(client, url, timeout=TIMEOUT)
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
        url = f"{STUDY_API_URL}/api/v1/pdca/total-pomodoros?start_date={start_date}"
        res = await get_with_retry(client, url, timeout=TIMEOUT)
        if res.status_code == 200:
            res_data = res.json()
            return res_data.get("total", 0)
    except Exception as e:
        print(f"Spoke Study Total Pomodoros Error: {e}")
    return 0

async def fetch_latest_insight(client: httpx.AsyncClient) -> Optional[dict]:
    try:
        url = f"{THINK_API_URL}/api/v1/thought/documents"
        res = await get_with_retry(client, url, timeout=TIMEOUT)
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
        url = f"{THINK_API_URL}/api/v1/thought/documents"
        res = await get_with_retry(client, url, timeout=TIMEOUT)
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
        url = f"{KAKEIBO_API_URL}/api/v1/kakeibo/finance/history?limit=1"
        res = await get_with_retry(client, url, timeout=TIMEOUT)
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
        url = f"{KAKEIBO_API_URL}/api/v1/kakeibo/finance/history?limit=50"
        res = await get_with_retry(client, url, timeout=TIMEOUT)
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

async def fetch_kakeibo_summary(client: httpx.AsyncClient, base_defense_balance: int = 0) -> Optional[dict]:
    try:
        url = f"{KAKEIBO_API_URL}/api/v1/kakeibo/summary?base_defense_balance={base_defense_balance}"
        res = await get_with_retry(client, url, timeout=TIMEOUT)
        if res.status_code == 200:
            res_data = res.json()
            return res_data.get("data", {})
    except Exception as e:
        print(f"Spoke Kakeibo Summary Fetch Error: {e}")
    return None

async def fetch_routines(client: httpx.AsyncClient) -> list:
    try:
        url = f"{CALENDAR_API_URL}/api/v1/calendar/routines"
        res = await get_with_retry(client, url, timeout=TIMEOUT)
        if res.status_code == 200:
            return res.json()
    except Exception as e:
        print(f"Spoke Calendar Routines Fetch Error: {e}")
    return []

@router.get("/summary")
async def get_dashboard_summary(
    request: Request,
    period: str = "all",
    base_defense_balance: int = 0,
    session: Session = Depends(get_session),
    user_id: int = Depends(get_current_user_id),
    username: str = Depends(get_current_username),
):
    # Vision目標データの取得 (Hubで管理)
    latest_vision = session.exec(select(Vision).where(Vision.user_id == user_id, Vision.is_active == True).order_by(Vision.recorded_at.desc())).first()

    # もしis_activeなビジョンがない場合、古いものでも取得
    if not latest_vision:
        latest_vision = session.exec(select(Vision).where(Vision.user_id == user_id).order_by(Vision.recorded_at.desc())).first()

    now = datetime.now()
    has_vision_window = False

    # 1. 期間パラメータに応じた日付の設定
    if period == "year":
        start_dt = datetime(now.year, 1, 1, 0, 0, 0)
        end_dt = datetime(now.year, 12, 31, 23, 59, 59)
        pomodoro_multiplier = 0.05
        task_multiplier = 0.5
        has_vision_window = latest_vision is not None
    elif period == "month":
        start_dt = datetime(now.year, now.month, 1, 0, 0, 0)
        if now.month == 12:
            end_dt = datetime(now.year + 1, 1, 1, 0, 0, 0) - timedelta(seconds=1)
        else:
            end_dt = datetime(now.year, now.month + 1, 1, 0, 0, 0) - timedelta(seconds=1)
        pomodoro_multiplier = 0.5
        task_multiplier = 5.0
        has_vision_window = latest_vision is not None
    elif period == "week":
        today_date = now.date()
        start_of_week = today_date - timedelta(days=today_date.weekday())  # 月曜日
        start_dt = datetime(start_of_week.year, start_of_week.month, start_of_week.day, 0, 0, 0)
        end_dt = start_dt + timedelta(days=7) - timedelta(seconds=1)       # 日曜日末尾
        pomodoro_multiplier = 2.0
        task_multiplier = 10.0
        has_vision_window = latest_vision is not None
    else:  # "all" もしくはデフォルト
        if latest_vision and latest_vision.start_date and latest_vision.target_date:
            start_dt = latest_vision.start_date.replace(tzinfo=None)
            end_dt = latest_vision.target_date.replace(tzinfo=None)
            has_vision_window = True
        else:
            # 目標未設定時はダミー期日を使わず、当月ウィンドウをクエリ範囲とし理論進捗は 0.0%
            start_dt = datetime(now.year, now.month, 1, 0, 0, 0)
            end_dt = now + timedelta(days=30)
            has_vision_window = False
        pomodoro_multiplier = 0.01
        task_multiplier = 0.1

    # 理論ペース進捗の計算（目標未設定時は 0.0% スタート）
    if has_vision_window:
        total_sec = (end_dt - start_dt).total_seconds()
        if total_sec > 0:
            elapsed_sec = (now - start_dt).total_seconds()
            theoretical_progress = max(0.0, min((elapsed_sec / total_sec) * 100, 100.0))
        else:
            theoretical_progress = 100.0
    else:
        theoretical_progress = 0.0

    # 目標期日（Vision）に対する正確な残日数カウントダウン計算（未設定時は None）
    if latest_vision and latest_vision.target_date:
        target_naive = latest_vision.target_date.replace(tzinfo=None)
        diff_sec = (target_naive - now).total_seconds()
        remaining_days = max(0, int(diff_sec // 86400) if diff_sec >= 0 else 0)
    else:
        remaining_days = None

    auth_header = request.headers.get("Authorization")
    headers = {"Authorization": auth_header} if auth_header else {}

    # 2. 各個別スポークから最新のログデータを「並行」且つ「単一クライアント」で非同期取得
    async with httpx.AsyncClient(headers=headers) as client:
        tasks = [
            fetch_latest_health(client),
            fetch_latest_pdca(client),
            fetch_latest_insight(client),
            fetch_latest_finance(client),
            fetch_spoke_calendar_events(client, start_dt.strftime("%Y-%m-%d"), end_dt.strftime("%Y-%m-%d")),
            fetch_total_pomodoros(client, start_dt.strftime("%Y-%m-%d")),
            fetch_recent_finance(client, days=3),
            fetch_recent_thoughts(client, days=3),
            fetch_kakeibo_summary(client, base_defense_balance),
            fetch_routines(client)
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
            kakeibo_summary,
            routines
        ) = await asyncio.gather(*tasks)

    # スポークから取得できなかった各データのローカルDBフォールバック (単一Hub構成 / AWS Lambda対応)
    three_days_ago = (now - timedelta(days=3)).date()

    if latest_health is None:
        try:
            h_row = session.exec(
                select(LifeStatusLog)
                .where(LifeStatusLog.user_id == user_id)
                .order_by(LifeStatusLog.date.desc())
            ).first()
            if h_row:
                latest_health = {
                    "id": h_row.id,
                    "user_id": h_row.user_id,
                    "date": h_row.date.isoformat(),
                    "sleep_hours": h_row.sleep_hours,
                    "water_intake": h_row.water_intake,
                    "exercise_minutes": h_row.exercise_minutes,
                    "meal_quality": h_row.meal_quality,
                    "has_image": h_row.daily_image is not None,
                }
        except Exception:
            pass

    if latest_pdca is None:
        try:
            p_row = session.exec(
                select(StudyPDCALog)
                .where(StudyPDCALog.user_id == user_id)
                .order_by(StudyPDCALog.date.desc())
            ).first()
            if p_row:
                latest_pdca = p_row.model_dump()
        except Exception:
            pass

    if total_pomodoros == 0:
        try:
            local_pomos = session.exec(
                select(func.sum(StudyPDCALog.pomodoro_count)).where(
                    StudyPDCALog.user_id == user_id,
                    StudyPDCALog.date >= start_dt.date(),
                )
            ).one()
            if local_pomos:
                total_pomodoros = local_pomos
        except Exception:
            pass

    if latest_insight is None:
        try:
            i_row = session.exec(
                select(ThoughtsLog)
                .where(ThoughtsLog.user_id == user_id, ThoughtsLog.category == "insight")
                .order_by(ThoughtsLog.created_at.desc())
            ).first()
            if i_row:
                latest_insight = i_row.model_dump()
        except Exception:
            pass

    if not recent_thoughts:
        try:
            t_rows = session.exec(
                select(ThoughtsLog).where(
                    ThoughtsLog.user_id == user_id,
                    ThoughtsLog.date >= three_days_ago,
                )
            ).all()
            recent_thoughts = [t.model_dump() for t in t_rows]
        except Exception:
            pass

    if latest_finance is None:
        try:
            f_row = session.exec(
                select(FiveAssetsLog)
                .where(FiveAssetsLog.user_id == user_id)
                .order_by(FiveAssetsLog.date.desc())
            ).first()
            if f_row:
                latest_finance = f_row.model_dump()
        except Exception:
            pass

    if not recent_finances:
        try:
            f_rows = session.exec(
                select(FiveAssetsLog).where(
                    FiveAssetsLog.user_id == user_id,
                    FiveAssetsLog.date >= three_days_ago,
                )
            ).all()
            recent_finances = [f.model_dump() for f in f_rows]
        except Exception:
            pass

    if not calendar_events:
        try:
            e_rows = session.exec(
                select(CalendarEvent).where(
                    CalendarEvent.user_id == user_id,
                    CalendarEvent.start_time >= start_dt,
                    CalendarEvent.start_time <= end_dt,
                )
            ).all()
            calendar_events = [
                {
                    "id": e.id,
                    "title": e.title,
                    "start_time": e.start_time.isoformat() if e.start_time else "",
                    "end_time": e.end_time.isoformat() if e.end_time else "",
                    "is_completed": e.is_completed,
                }
                for e in e_rows
            ]
        except Exception:
            pass

    if not routines:
        try:
            r_rows = session.exec(
                select(Routine).where(Routine.user_id == user_id)
            ).all()
            routines = [r.model_dump() for r in r_rows]
        except Exception:
            pass

    # 家計簿サマリーがspokeから取得できなかった場合のローカルDB直接集計フォールバック
    if not kakeibo_summary or kakeibo_summary.get("status") in ["取得失敗", None]:
        start_of_month = datetime(now.year, now.month, 1)
        if now.month == 12:
            end_of_month = datetime(now.year + 1, 1, 1)
        else:
            end_of_month = datetime(now.year, now.month + 1, 1)
        
        try:
            tx_stmt = select(func.sum(KakeiboTransaction.amount)).where(
                KakeiboTransaction.recorded_at >= start_of_month,
                KakeiboTransaction.recorded_at < end_of_month,
                KakeiboTransaction.user_id == user_id
            )
            local_total_spent = session.exec(tx_stmt).one() or 0
        except Exception:
            local_total_spent = 0
            
        try:
            current_month_str = now.strftime("%Y-%m")
            budget_rec = session.exec(
                select(KakeiboBudget).where(
                    KakeiboBudget.month == current_month_str,
                    KakeiboBudget.user_id == user_id
                )
            ).first()
            monthly_budget = budget_rec.amount if budget_rec else 0
        except Exception:
            monthly_budget = 0

        remaining_budget = monthly_budget - local_total_spent
        days_in_month = calendar.monthrange(now.year, now.month)[1]
        elapsed_days = now.day
        elapsed_ratio = elapsed_days / days_in_month
        spent_ratio = local_total_spent / monthly_budget if monthly_budget > 0 else 0

        if monthly_budget == 0 and local_total_spent == 0:
            status_msg = "未設定"
        elif local_total_spent == 0:
            status_msg = "未計測"
        else:
            status_msg = "順調！" if spent_ratio <= elapsed_ratio else "要警戒！"

        monthly_cost = local_total_spent if local_total_spent >= 10000 else 10000
        survival_runway = round(base_defense_balance / monthly_cost, 1) if base_defense_balance > 0 else 0.0

        kakeibo_summary = {
            "monthly_budget": monthly_budget,
            "total_spent": local_total_spent,
            "remaining_budget": remaining_budget,
            "status": status_msg,
            "free_defense_balance": base_defense_balance,
            "survival_runway": survival_runway
        }
    elif kakeibo_summary.get("total_spent", 0) == 0 and kakeibo_summary.get("status") == "取得失敗":
        kakeibo_summary["status"] = "未設定"

    # 3. イベント取得・進捗計算（初期状態・実績0件では時間経過による自動加算を行わず 0.00% から開始）
    completed_tasks = sum(1 for e in calendar_events if e.get("is_completed", False))
    task_progress = completed_tasks * task_multiplier
    bonus_progress = total_pomodoros * pomodoro_multiplier

    # ルーティンの全達成ボーナス (+5.0%)
    routine_bonus = 0.0
    if routines and all(r.get("is_completed_today", False) for r in routines):
        routine_bonus = 5.0

    earned_progress = bonus_progress + task_progress + routine_bonus
    if earned_progress <= 0:
        # 実績（タスク完了・ポモドーロ・習慣達成）が未入力の場合は進捗・差分ともに 0.0 から開始
        actual_progress = 0.0
        theoretical_progress = 0.0
        delta = 0.0
    else:
        actual_progress = min(100.0, earned_progress)
        delta = actual_progress - theoretical_progress

    latest_event_title = "未達成"
    if calendar_events:
        sorted_events = sorted(calendar_events, key=lambda x: x.get("start_time", ""), reverse=True)
        if sorted_events:
            latest_event_title = sorted_events[0].get("title", "未達成")

    # 4. 脳バフ状態の計算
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

    # 5. 5つの力・防衛認知デバッグアラートの相関チェック（尺取り法 O(N) による3日間スライディングウィンドウ集計）
    debug_alert = None
    dated_noise: list[tuple[date, int]] = []
    for f in recent_finances:
        f_date_raw = f.get("date")
        try:
            f_date = f_date_raw if isinstance(f_date_raw, date) else date.fromisoformat(str(f_date_raw).split("T")[0])
            dated_noise.append((f_date, int(f.get("noise_expense", 0) or 0)))
        except (ValueError, TypeError):
            pass
    dated_noise.sort(key=lambda x: x[0])
    recent_noise_sum, _, _ = sliding_window_max_window_sum(dated_noise, window_days=3)

    if recent_noise_sum >= 2000:
        stress_keywords = ["焦", "不安", "ストレス", "他人", "比較", "疲", "しんどい", "眠れない"]
        has_stress_log = any(
            any(kw in t.get("content", "") for kw in stress_keywords) for t in recent_thoughts
        )
        if has_stress_log:
            debug_alert = f"{username}さん、お金を『貯める力』にバグが発生中だよ。睡眠不足から脳内ノイズにジャックされてノイズ食や無駄遣いが増えている形跡があるから、今日はペースを一度緩めて早く寝よう！"

    # 5.5 計算量最適化エンジン（DP / BFS / ダイクストラ）による行動最適化解析
    dp_intervals = []
    for ev in calendar_events:
        try:
            s_ts = datetime.fromisoformat(str(ev.get("start_time", "")).replace("Z", "+00:00")).timestamp()
            e_ts = datetime.fromisoformat(str(ev.get("end_time", "")).replace("Z", "+00:00")).timestamp()
            if e_ts > s_ts:
                weight = 2.0 if ev.get("is_completed") else 1.0
                dp_intervals.append((s_ts, e_ts, weight, str(ev.get("title", "タスク"))))
        except Exception:
            pass
    optimal_schedule_score, optimal_schedule_titles = weighted_interval_scheduling_dp(dp_intervals)

    bfs_bottleneck = "sleep_deficit" if not brain_buff else ("noise_expense" if recent_noise_sum >= 2000 else "progress_delay")
    causal_impact_hops = bfs_causal_impact(bfs_bottleneck)

    dijkstra_plan = dijkstra_optimal_action_path(
        brain_buff=brain_buff,
        kakeibo_status=kakeibo_summary.get("status", "未設定"),
        completed_tasks=completed_tasks,
        total_pomodoros=total_pomodoros,
    )

    # 6. AIへのコンテキスト文字列の生成
    context = f"""
    - 健康睡眠時間: {latest_health.get('sleep_hours') if latest_health else "未入力"}
    - 食事クオリティ: {latest_health.get('meal_quality') if latest_health else "未入力"}
    - 目標: {latest_vision.content if latest_vision else "未設定"}
    - 直近のPDCA課題: {latest_pdca.get('plan_task') if latest_pdca else "なし"} (ポモドーロ: {latest_pdca.get('pomodoro_count', 0) if latest_pdca else 0}回)
    - 直近の気づき: {latest_insight.get('content') if latest_insight else "なし"}
    - 完了タスク: {latest_event_title}
    - 最適アクション経路(Dijkstra): {dijkstra_plan.get('next_recommended_action')}
    """
    past_learning = latest_insight.get('content') if latest_insight else "特になし"

    ai_mission = await ask_strategy_ai(context, delta, past_learning, username)

    serialized_vision = None
    if latest_vision:
        start_iso = latest_vision.start_date.isoformat() if latest_vision.start_date else None
        target_iso = latest_vision.target_date.isoformat() if latest_vision.target_date else None
        recorded_iso = latest_vision.recorded_at.isoformat() if latest_vision.recorded_at else None
        serialized_vision = {
            "id": latest_vision.id,
            "user_id": latest_vision.user_id,
            "content": latest_vision.content,
            "term": latest_vision.term,
            "desire_level": latest_vision.desire_level,
            "desireLevel": latest_vision.desire_level,
            "start_date": start_iso,
            "startDate": start_iso,
            "target_date": target_iso,
            "targetDate": target_iso,
            "is_active": latest_vision.is_active,
            "isActive": latest_vision.is_active,
            "recorded_at": recorded_iso,
        }

    return {
        "success": True,
        "data": {
            "username": username,
            "the_one_thing": ai_mission,
            "latest_health": latest_health,
            "latest_vision": serialized_vision,
            "latest_insight": latest_insight,
            "kakeibo_summary": kakeibo_summary,
            "progress": round(actual_progress, 4),
            "theoretical_progress": round(theoretical_progress, 4),
            "remaining_days": remaining_days,
            "delta": round(delta, 4),
            "brain_buff": brain_buff,
            "debug_alert": debug_alert,
            "optimization": {
                "sliding_window_3d_noise": recent_noise_sum,
                "dp_optimal_schedule_score": optimal_schedule_score,
                "dp_optimal_schedule_titles": optimal_schedule_titles,
                "bfs_bottleneck": bfs_bottleneck,
                "bfs_causal_hops": causal_impact_hops,
                "dijkstra_plan": dijkstra_plan,
            },
        }
    }

@router.get("/summary/db-stats")
async def get_db_stats(session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    try:
        kakeibo_count = session.exec(select(func.count(KakeiboTransaction.id)).where(KakeiboTransaction.user_id == user_id)).one()
        health_count = session.exec(select(func.count(LifeStatusLog.id)).where(LifeStatusLog.user_id == user_id)).one()
        study_count = session.exec(select(func.count(StudyPDCALog.id)).where(StudyPDCALog.user_id == user_id)).one()
        vision_count = session.exec(select(func.count(Vision.id)).where(Vision.user_id == user_id)).one()
        thought_count = session.exec(select(func.count(ThoughtsLog.id)).where(ThoughtsLog.user_id == user_id)).one()
        
        return {
            "success": True,
            "stats": {
                "kakeibo": kakeibo_count,
                "health": health_count,
                "study": study_count,
                "vision": vision_count,
                "thought": thought_count,
                "total": kakeibo_count + health_count + study_count + vision_count + thought_count
            }
        }
    except Exception as e:
        print(f"Error fetching DB stats: {e}")
        return {
            "success": False,
            "stats": {
                "kakeibo": 0,
                "health": 0,
                "study": 0,
                "vision": 0,
                "thought": 0,
                "total": 0
            }
        }