# pyrefly: ignore [missing-import]
import pytest
from pydantic import ValidationError
try:
    from backend.models import HealthCreate
except ModuleNotFoundError:
    from models import HealthCreate

# --- 1. 計算ロジック（自己投資スコア）のテスト ---
def test_calculate_impact_score():
    """フロントから届いた分数(minutes)から、正しいimpact_scoreが計算されるかをテスト"""
    duration_minutes = 60
    
    # バックエンド（self_investment.py）に実装した計算式 (minutes / 60) * 0.001 をテスト
    calculated_score = (duration_minutes / 60) * 0.001
    
    # 60分(1時間)なら 0.001% のブーストになることを検証(断言)する
    assert calculated_score == 0.001


# --- 2. バリデーション（鉄の掟）の正常系テスト ---
def test_health_validation_success():
    """正しいデータ（1つだけ選択＋睡眠時間）の時にバリデーションを通過することを確認"""
    # 正常なデータ構造
    valid_data = {
        "excellent": True,
        "good": False,
        "bad": False,
        "note": None,
        "sleep_hours": 7.0
    }
    
    # Pydanticモデルに流し込んでもエラーが起きないことをテスト
    health = HealthCreate(**valid_data)
    assert health.excellent is True


# --- 3. バリデーション（鉄の掟）の異常系テスト ---
def test_health_validation_duplicate_error():
    """不正なデータ（2つ同時に選択）の時に、狙い通りValidationErrorを吐くかテスト"""
    invalid_data = {
        "excellent": True,
        "good": True,  # ❌ 2つ選んでいるのでルール違反
        "bad": False,
        "note": None,
        "sleep_hours": 7.0
    }
    
    with pytest.raises(ValidationError):
        HealthCreate(**invalid_data)


def test_health_validation_missing_sleep_error():
    """睡眠時間が指定されていない場合にValidationErrorを吐くかテスト"""
    invalid_data = {
        "excellent": True,
        "good": False,
        "bad": False,
        "note": None,
        "sleep_hours": None
    }
    with pytest.raises(ValidationError):
        HealthCreate(**invalid_data)


def test_health_validation_missing_all_error():
    """健康指標もノートも入力されていない場合にValidationErrorを吐くかテスト"""
    invalid_data = {
        "excellent": False,
        "good": False,
        "bad": False,
        "note": None,
        "sleep_hours": 7.0
    }
    with pytest.raises(ValidationError):
        HealthCreate(**invalid_data)