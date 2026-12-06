"""
AI Life-OS Algorithm & Complexity Optimization Engine
=====================================================
計算量を考慮した6つの主要アルゴリズムを提供するモジュール:
1. 二分探索 (Binary Search): O(log N) によるソート済み時系列ログの区間抽出
2. 尺取り法 (Sliding Window / Two Pointers): O(N) による連続期間ノイズ支出・ストリーク解析
3. 動的計画法 (DP): O(N log N) 重み付き区間スケジューリング & O(N * W) ポモドーロ最適配分
4. 幅優先探索 (BFS): O(V + E) によるライフログ指標間の最短因果伝播探索
5. ダイクストラ法 (Dijkstra): O((V + E) log V) による現在状態→目標達成の最小負荷アクション経路探索
6. 逆ポーランド記法 (RPN / Shunting-Yard): O(N) による eval() 不使用の安全な数式評価
"""

from bisect import bisect_left, bisect_right
from collections import deque
from datetime import date
import heapq
import re
from typing import Any, Callable, Dict, List, Optional, Tuple, TypeVar

T = TypeVar("T")


# ==============================================================================
# 1. 二分探索 (Binary Search) — O(log N + K)
# ==============================================================================
def binary_search_range(
    sorted_items: List[T],
    key_fn: Callable[[T], Any],
    low: Any,
    high: Any,
) -> List[T]:
    """
    昇順ソート済みリストから [low, high] の範囲に収まる要素を O(log N + K) で抽出する。
    (線形探索 O(N) を回避)
    """
    if not sorted_items:
        return []
    keys = [key_fn(item) for item in sorted_items]
    left = bisect_left(keys, low)
    right = bisect_right(keys, high)
    return sorted_items[left:right]


def binary_search_date_window(
    sorted_records: List[Dict[str, Any]],
    date_field: str,
    start_date_str: str,
    end_date_str: str,
) -> List[Dict[str, Any]]:
    """
    日付文字列 (YYYY-MM-DD...) で昇順ソート済みのレコード配列から
    指定期間 [start_date_str, end_date_str] の要素を O(log N + K) で抽出する。
    """
    if not sorted_records:
        return []

    def extract_day(rec: Dict[str, Any]) -> str:
        raw = str(rec.get(date_field, ""))
        return raw.split("T")[0]

    return binary_search_range(sorted_records, extract_day, start_date_str, end_date_str)


# ==============================================================================
# 2. 尺取り法 (Sliding Window / Two Pointers) — O(N)
# ==============================================================================
def sliding_window_max_window_sum(
    dated_values: List[Tuple[date, int]],
    window_days: int = 3,
) -> Tuple[int, Optional[date], Optional[date]]:
    """
    (date, value) の昇順ソート済みリストに対し、尺取り法 (Two Pointers) で
    任意の `window_days` 日間における合計値の最大値を O(N) で求める。
    戻り値: (最大合計値, 開始日, 終了日)
    """
    if not dated_values or window_days <= 0:
        return 0, None, None

    max_sum = 0
    best_start: Optional[date] = None
    best_end: Optional[date] = None

    current_sum = 0
    left = 0
    n = len(dated_values)

    for right in range(n):
        r_date, r_val = dated_values[right]
        current_sum += r_val

        # 左端ポインタをウィンドウ幅 (window_days - 1 日以内) に収まるまで進める
        while left <= right and (r_date - dated_values[left][0]).days >= window_days:
            current_sum -= dated_values[left][1]
            left += 1

        if current_sum > max_sum:
            max_sum = current_sum
            best_start = dated_values[left][0]
            best_end = r_date

    return max_sum, best_start, best_end


def sliding_window_longest_streak(sorted_dates: List[date]) -> int:
    """
    昇順ソート済み日付リストから最長連続記録日数（ストリーク）を尺取り法 O(N) で算出する。
    重複日付も自動で無視する。
    """
    if not sorted_dates:
        return 0

    best = 1
    current = 1
    for i in range(1, len(sorted_dates)):
        diff = (sorted_dates[i] - sorted_dates[i - 1]).days
        if diff == 0:
            continue
        elif diff == 1:
            current += 1
            if current > best:
                best = current
        else:
            current = 1
    return best


# ==============================================================================
# 3. 動的計画法 (DP) — O(N log N) / O(N * W)
# ==============================================================================
def weighted_interval_scheduling_dp(
    intervals: List[Tuple[float, float, float, str]],
) -> Tuple[float, List[str]]:
    """
    重み付き区間スケジューリング問題 (Weighted Interval Scheduling) を
    DP + 二分探索により O(N log N) で解く。

    各要素: (start_ts, end_ts, weight, label)
    戻り値: (最大総価値, 選択されたラベル一覧)
    """
    if not intervals:
        return 0.0, []

    # 終了時刻昇順でソート: O(N log N)
    sorted_iv = sorted(intervals, key=lambda x: x[1])
    n = len(sorted_iv)
    ends = [iv[1] for iv in sorted_iv]

    # p[i]: i番目の区間と重複しない直前の最大インデックス (1-indexed, 存在しなければ 0)
    prev_compatible = [0] * (n + 1)
    for i in range(1, n + 1):
        start_i = sorted_iv[i - 1][0]
        # ends[idx] <= start_i を満たす最大の idx を二分探索 O(log N)
        idx = bisect_right(ends, start_i)
        prev_compatible[i] = idx

    # DPテーブル構築: O(N)
    dp = [0.0] * (n + 1)
    take = [False] * (n + 1)
    for i in range(1, n + 1):
        weight_i = sorted_iv[i - 1][2]
        include_val = weight_i + dp[prev_compatible[i]]
        exclude_val = dp[i - 1]
        if include_val > exclude_val:
            dp[i] = include_val
            take[i] = True
        else:
            dp[i] = exclude_val

    # 選択された区間を復元: O(N)
    chosen: List[str] = []
    i = n
    while i > 0:
        if take[i]:
            chosen.append(sorted_iv[i - 1][3])
            i = prev_compatible[i]
        else:
            i -= 1
    chosen.reverse()
    return round(dp[n], 4), chosen


def knapsack_pomodoro_dp(
    tasks: List[Tuple[int, int, str]],
    max_pomodoros: int,
) -> Tuple[int, List[str]]:
    """
    0-1 ナップサック DP (O(N * W)) により、利用可能なポモドーロ枠 `max_pomodoros` 以内で
    獲得 XP (価値) を最大化するタスクの組み合わせを算出する。

    各要素: (cost_pomodoros, xp_value, task_name)
    """
    if not tasks or max_pomodoros <= 0:
        return 0, []

    n = len(tasks)
    w_cap = max_pomodoros
    dp = [[0] * (w_cap + 1) for _ in range(n + 1)]

    for i in range(1, n + 1):
        cost, val, _ = tasks[i - 1]
        for w in range(w_cap + 1):
            dp[i][w] = dp[i - 1][w]
            if cost <= w:
                cand = dp[i - 1][w - cost] + val
                if cand > dp[i][w]:
                    dp[i][w] = cand

    chosen: List[str] = []
    w = w_cap
    for i in range(n, 0, -1):
        if dp[i][w] != dp[i - 1][w]:
            cost, _, name = tasks[i - 1]
            chosen.append(name)
            w -= cost
    chosen.reverse()
    return dp[n][w_cap], chosen


# ==============================================================================
# 4. 幅優先探索 (BFS) — O(V + E)
# ==============================================================================
LIFE_OS_CAUSAL_GRAPH: Dict[str, List[str]] = {
    "sleep_deficit": ["brain_buff_off", "stress_spike"],
    "brain_buff_off": ["study_efficiency_drop", "noise_expense"],
    "stress_spike": ["noise_expense", "routine_skip"],
    "noise_expense": ["budget_alert", "runway_shrink"],
    "study_efficiency_drop": ["progress_delay"],
    "routine_skip": ["progress_delay"],
    "budget_alert": ["goal_risk"],
    "runway_shrink": ["goal_risk"],
    "progress_delay": ["goal_risk"],
    "goal_risk": [],
}


def bfs_causal_impact(
    start_node: str,
    graph: Optional[Dict[str, List[str]]] = None,
) -> Dict[str, int]:
    """
    幅優先探索 (BFS) を用いて、あるボトルネック指標 (`start_node`) から
    他ドメイン指標への最短波及ホップ数を O(V + E) で算出する。
    """
    g = graph if graph is not None else LIFE_OS_CAUSAL_GRAPH
    if start_node not in g:
        return {}

    distances: Dict[str, int] = {start_node: 0}
    queue: deque[str] = deque([start_node])

    while queue:
        curr = queue.popleft()
        curr_dist = distances[curr]
        for nxt in g.get(curr, []):
            if nxt not in distances:
                distances[nxt] = curr_dist + 1
                queue.append(nxt)

    return distances


# ==============================================================================
# 5. ダイクストラ法 (Dijkstra) — O((V + E) log V)
# ==============================================================================
def dijkstra_optimal_action_path(
    brain_buff: bool,
    kakeibo_status: str,
    completed_tasks: int,
    total_pomodoros: int,
) -> Dict[str, Any]:
    """
    ダイクストラ法 (優先度付きキュー `heapq`, 計算量 O((V + E) log V)) を用いて、
    ユーザーの現在状態 ("current_state") から目標到達 ("goal_boost") までの
    最小負荷（最適効率）アクション経路を算出する。
    """
    # 現在のコンディションに応じて各アクションのエッジコスト（実行負荷）を動的に設定
    sleep_cost = 1.0 if not brain_buff else 3.5
    budget_cost = 1.5 if kakeibo_status in ("要警戒！", "未設定") else 3.0
    focus_cost = 1.2 if brain_buff else 2.8
    task_cost = 1.4 if completed_tasks == 0 else 2.0
    review_cost = 1.0 if total_pomodoros > 0 else 2.5

    graph: Dict[str, List[Tuple[str, float]]] = {
        "current_state": [
            ("restore_health", sleep_cost),
            ("optimize_budget", budget_cost),
            ("deep_focus_session", focus_cost),
            ("complete_calendar_task", task_cost),
        ],
        "restore_health": [
            ("deep_focus_session", 1.0),
            ("complete_calendar_task", 1.2),
        ],
        "optimize_budget": [
            ("deep_focus_session", 1.3),
            ("goal_boost", 1.8),
        ],
        "deep_focus_session": [
            ("pdca_review", review_cost),
            ("goal_boost", 1.5),
        ],
        "complete_calendar_task": [
            ("pdca_review", 1.2),
            ("goal_boost", 1.4),
        ],
        "pdca_review": [
            ("goal_boost", 0.8),
        ],
        "goal_boost": [],
    }

    start = "current_state"
    target = "goal_boost"

    dist: Dict[str, float] = {start: 0.0}
    prev: Dict[str, Optional[str]] = {start: None}
    pq: List[Tuple[float, str]] = [(0.0, start)]

    while pq:
        curr_cost, node = heapq.heappop(pq)
        if curr_cost > dist.get(node, float("inf")):
            continue
        if node == target:
            break

        for nxt, weight in graph.get(node, []):
            new_cost = curr_cost + weight
            if new_cost < dist.get(nxt, float("inf")):
                dist[nxt] = new_cost
                prev[nxt] = node
                heapq.heappush(pq, (new_cost, nxt))

    # 経路復元
    path: List[str] = []
    cur: Optional[str] = target
    while cur is not None:
        path.append(cur)
        cur = prev.get(cur)
    path.reverse()

    labels = {
        "current_state": "現在状態",
        "restore_health": "睡眠・水分で脳バフ回復",
        "optimize_budget": "予算・ノイズ支出の見直し",
        "deep_focus_session": "ポモドーロ集中セッション",
        "complete_calendar_task": "カレンダー重要タスク完了",
        "pdca_review": "PDCA振り返り記録",
        "goal_boost": "目標達成ブースト",
    }

    return {
        "total_cost": round(dist.get(target, 0.0), 2),
        "path": path,
        "labels": [labels.get(step, step) for step in path],
        "next_recommended_action": labels.get(path[1], "タスク完了") if len(path) > 1 else "目標達成ブースト",
    }


# ==============================================================================
# 6. 逆ポーランド記法 (RPN / Shunting-Yard) — O(N)
# ==============================================================================
_TOKEN_RE = re.compile(r"\d+(?:\.\d+)?|[+\-*/()]")
_PRECEDENCE = {"+": 1, "-": 1, "*": 2, "/": 2}


def infix_to_rpn(expression: str) -> List[str]:
    """
    操車場アルゴリズム (Shunting-Yard) により中置記法を逆ポーランド記法 (RPN) に O(N) で変換する。
    """
    tokens = _TOKEN_RE.findall(expression.replace(" ", ""))
    output: List[str] = []
    ops: List[str] = []

    for tok in tokens:
        if tok[0].isdigit():
            output.append(tok)
        elif tok in _PRECEDENCE:
            while ops and ops[-1] in _PRECEDENCE and _PRECEDENCE[ops[-1]] >= _PRECEDENCE[tok]:
                output.append(ops.pop())
            ops.append(tok)
        elif tok == "(":
            ops.append(tok)
        elif tok == ")":
            while ops and ops[-1] != "(":
                output.append(ops.pop())
            if not ops:
                raise ValueError("括弧の対応が不正です。")
            ops.pop()

    while ops:
        top = ops.pop()
        if top in ("(", ")"):
            raise ValueError("括弧の対応が不正です。")
        output.append(top)

    return output


def evaluate_rpn_expression(expression: str) -> float:
    """
    中置記法の数式を逆ポーランド記法 (RPN) に変換し、スタックを用いて O(N) で安全に計算する。
    eval() を一切使わないためインジェクション耐性がある。
    """
    rpn_tokens = infix_to_rpn(expression)
    if not rpn_tokens:
        raise ValueError("計算可能な式が見つかりません。")

    stack: List[float] = []
    for tok in rpn_tokens:
        if tok in _PRECEDENCE:
            if len(stack) < 2:
                raise ValueError("演算子に対するオペランドが不足しています。")
            b = stack.pop()
            a = stack.pop()
            if tok == "+":
                stack.append(a + b)
            elif tok == "-":
                stack.append(a - b)
            elif tok == "*":
                stack.append(a * b)
            elif tok == "/":
                if b == 0:
                    raise ZeroDivisionError("0で割ることはできません。")
                stack.append(a / b)
        else:
            stack.append(float(tok))

    if len(stack) != 1:
        raise ValueError("数式の構文が不正です。")
    return stack[0]
