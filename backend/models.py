# pyrefly: ignore [missing-import]
from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime
from pydantic import ConfigDict, model_validator

# 【完全性(Integrity) / 保守性(Maintainability)】
# 入力用データ(Create)とDB保存用モデルを分離する設計パターンを採用。
# API経由でクライアントから勝手に `id` や `recorded_at` を上書きされる（マスアサインメント脆弱性）のを防ぐ。
class HealthCreate(SQLModel):
    excellent: bool = False
    good: bool = False
    bad: bool = False
    note: Optional[str] = None
    sleep_score: Optional[int] = Field(default=None, ge=0, le=100)
    sleep_note: Optional[str] = None
    morning_activity: Optional[str] = None

    @model_validator(mode='after')
    def check_exclusive_input(self) -> "HealthCreate":
        icon_count = sum([self.excellent, self.good, self.bad])
        has_note = bool(self.note and self.note.strip())
        total_inputs = icon_count + (1 if has_note else 0)
        
        has_sleep = self.sleep_score is not None or bool(self.sleep_note and self.sleep_note.strip())
        has_morning = bool(self.morning_activity and self.morning_activity.strip())

        if total_inputs > 1:
            raise ValueError('アイコン3種と自由記述のうち、同時に選べるのは1つだけです。')
        if total_inputs == 0 and not has_sleep and not has_morning:
            raise ValueError('健康状態、睡眠、または朝活のいずれかを入力してください。')
        
        return self

class Health(HealthCreate, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    recorded_at: datetime = Field(default_factory=datetime.now)


class VisionCreate(SQLModel):
    content: str
    term: str  # 'short', 'medium', 'long'
    desire_level: int = Field(alias="desireLevel", lt=6)
    start_date: Optional[datetime] = Field(default=None, alias="startDate")
    target_date: Optional[datetime] = Field(default=None, alias="targetDate")

class Vision(VisionCreate, table=True):
    model_config = ConfigDict(populate_by_name=True)
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1)
    recorded_at: datetime = Field(default_factory=datetime.now)

class SelfInvestmentCreate(SQLModel):
    activity_name: str # 例: "AWS SAA 学習", "Life-OS 開発"
    duration_minutes: int # 活動時間（分）
    category: str # 例: "学習", "開発", "運動"

class SelfInvestment(SelfInvestmentCreate, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    impact_score: float = 0.0
    recorded_at: datetime = Field(default_factory=datetime.now)

class DailyInsightCreate(SQLModel):
        content: str
        action_change: str

class DailyInsight(DailyInsightCreate, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    recorded_at: datetime = Field(default_factory=datetime.now)

class CalendarEventCreate(SQLModel):
    title: str
    description: Optional[str] = None
    start_time: datetime
    end_time: datetime
    is_completed: bool = False
    type: str = Field(default="event")
    repeat: str = Field(default="none")

class CalendarEvent(CalendarEventCreate, table=True):
    model_config = ConfigDict(populate_by_name=True)
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1)
    recorded_at: datetime = Field(default_factory=datetime.now)

class RoutineCreate(SQLModel):
    title: str
    target_hour: int = Field(default=9)
    is_completed_today: bool = False
    streak_days: int = 0

class Routine(RoutineCreate, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1)
    updated_at: datetime = Field(default_factory=datetime.now)

# --- ★新規追加: Kakeibo (家計簿) ---
class KakeiboTransactionCreate(SQLModel):
    amount: int
    category: str # 例: "食費", "交際費", "固定費", "その他"
    note: Optional[str] = None
    is_fixed_cost: bool = Field(default=False, alias="isFixedCost")

class KakeiboTransaction(KakeiboTransactionCreate, table=True):
    model_config = ConfigDict(populate_by_name=True)
    id: Optional[int] = Field(default=None, primary_key=True)
    recorded_at: datetime = Field(default_factory=datetime.now)

class KakeiboFixedCostCreate(SQLModel):
    amount: int
    category: str
    note: str
    day_of_month: int = Field(default=1, ge=1, le=31) # 毎月何日に自動記録するか

class KakeiboFixedCost(KakeiboFixedCostCreate, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    is_active: bool = Field(default=True)

class KakeiboBudgetCreate(SQLModel):
    amount: int
    month: str # 例: "2026-06"

class KakeiboBudget(KakeiboBudgetCreate, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    recorded_at: datetime = Field(default_factory=datetime.now)

# --- ★新規追加: Thought Dialogue (AI参謀チャット) ---
class ThoughtMessage(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    role: str # "user" または "assistant"
    content: str
    recorded_at: datetime = Field(default_factory=datetime.now)