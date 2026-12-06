from datetime import date, timedelta
import pytest

from services.algorithm_engine import (
    binary_search_date_window,
    sliding_window_max_window_sum,
    sliding_window_longest_streak,
    weighted_interval_scheduling_dp,
    knapsack_pomodoro_dp,
    bfs_causal_impact,
    dijkstra_optimal_action_path,
    evaluate_rpn_expression,
)


def test_binary_search_date_window():
    records = [
        {"date": "2026-12-01", "val": 1},
        {"date": "2026-12-03", "val": 2},
        {"date": "2026-12-05", "val": 3},
        {"date": "2026-12-10", "val": 4},
    ]
    res = binary_search_date_window(records, "date", "2026-12-02", "2026-12-06")
    assert [r["val"] for r in res] == [2, 3]


def test_sliding_window_max_window_sum_and_streak():
    base = date(2026, 12, 1)
    data = [
        (base, 500),
        (base + timedelta(days=1), 1200),
        (base + timedelta(days=2), 900),
        (base + timedelta(days=5), 300),
    ]
    max_sum, start, end = sliding_window_max_window_sum(data, window_days=3)
    assert max_sum == 2600
    assert start == base
    assert end == base + timedelta(days=2)

    streak = sliding_window_longest_streak([d for d, _ in data])
    assert streak == 3


def test_weighted_interval_scheduling_dp():
    # (start, end, weight, label)
    intervals = [
        (0.0, 3.0, 3.0, "A"),
        (1.0, 5.0, 5.0, "B"),
        (3.0, 6.0, 4.0, "C"),
        (6.0, 8.0, 2.0, "D"),
    ]
    best_score, chosen = weighted_interval_scheduling_dp(intervals)
    # A(3) + C(4) + D(2) = 9.0 > B(5) + D(2) = 7.0
    assert best_score == 9.0
    assert chosen == ["A", "C", "D"]


def test_knapsack_pomodoro_dp():
    tasks = [
        (2, 120, "アルゴリズム演習"),
        (3, 200, "API設計"),
        (4, 260, "フロント最適化"),
    ]
    best_xp, chosen = knapsack_pomodoro_dp(tasks, max_pomodoros=5)
    assert best_xp == 320
    assert chosen == ["アルゴリズム演習", "API設計"]


def test_bfs_causal_impact():
    hops = bfs_causal_impact("sleep_deficit")
    assert hops["sleep_deficit"] == 0
    assert hops["brain_buff_off"] == 1
    assert hops["noise_expense"] == 2
    assert hops["goal_risk"] == 4


def test_dijkstra_optimal_action_path():
    plan_low_health = dijkstra_optimal_action_path(
        brain_buff=False,
        kakeibo_status="順調！",
        completed_tasks=1,
        total_pomodoros=1,
    )
    assert plan_low_health["path"][0] == "current_state"
    assert plan_low_health["path"][-1] == "goal_boost"
    assert plan_low_health["total_cost"] > 0

    plan_buff_on = dijkstra_optimal_action_path(
        brain_buff=True,
        kakeibo_status="順調！",
        completed_tasks=1,
        total_pomodoros=2,
    )
    assert plan_buff_on["path"][1] == "deep_focus_session"


def test_evaluate_rpn_expression():
    assert evaluate_rpn_expression("1200 + 500 * 2") == 2200.0
    assert evaluate_rpn_expression("(3000 - 500) / 2") == 1250.0
    with pytest.raises(ZeroDivisionError):
        evaluate_rpn_expression("100 / 0")
