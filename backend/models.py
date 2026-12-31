# pyrefly: ignore [missing-import]
from sqlmodel import SQLModel, Field, UniqueConstraint
from typing import Optional
from datetime import datetime, date as dt_date
from pydantic import ConfigDict, model_validator

# 【完全性(Integrity) / 保守性(Maintainability)】
# 入力用データ(Create)とDB保存用モデルを分離する設計パターンを採用。
# API経由でクライアントから勝手に `id` や `recorded_at` を上書きされる（マスアサインメント脆弱性）のを防ぐ。
class HealthCreate(SQLModel):
    excellent: bool = False
    good: bool = False
    bad: bool = False
    note: Optional[str] = None
    sleep_hours: Optional[float] = Field(default=None, ge=0.0, le=24.0)
    sleep_note: Optional[str] = None
    morning_activity: Optional[str] = None

    @model_validator(mode='after')
    def check_exclusive_input(self) -> "HealthCreate":
        icon_count = sum([self.excellent, self.good, self.bad])
        has_note = bool(self.note and self.note.strip())
        total_inputs = icon_count + (1 if has_note else 0)

        if total_inputs != 1:
            raise ValueError('アイコン3種と自由記述のうち、必ず1つだけ入力してください。')
        
        if self.sleep_hours is None:
            raise ValueError('睡眠時間は入力必須です。')
        
        return self

class Health(HealthCreate, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1, index=True)
    recorded_at: datetime = Field(default_factory=datetime.now)


class VisionCreate(SQLModel):
    content: str
    term: str  # 'short', 'medium', 'long'
    desire_level: int = Field(alias="desireLevel", lt=6)
    start_date: Optional[datetime] = Field(default=None, alias="startDate")
    target_date: Optional[datetime] = Field(default=None, alias="targetDate")
    is_active: bool = Field(default=True, alias="isActive")

class Vision(VisionCreate, table=True):
    model_config = ConfigDict(populate_by_name=True)
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1, index=True)
    recorded_at: datetime = Field(default_factory=datetime.now)

class SelfInvestmentCreate(SQLModel):
    activity_name: str # 例: "AWS SAA 学習", "Life-OS 開発"
    duration_minutes: int # 活動時間（分）
    category: str # 例: "学習", "開発", "運動"

class SelfInvestment(SelfInvestmentCreate, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1, index=True)
    impact_score: float = 0.0
    recorded_at: datetime = Field(default_factory=datetime.now)

class DailyInsightCreate(SQLModel):
        content: str
        action_change: str

class DailyInsight(DailyInsightCreate, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1, index=True)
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
    user_id: int = Field(default=1, index=True)
    recorded_at: datetime = Field(default_factory=datetime.now)

class RoutineCreate(SQLModel):
    title: str
    target_hour: int = Field(default=9)
    is_completed_today: bool = False
    streak_days: int = 0

class Routine(RoutineCreate, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1, index=True)
    updated_at: datetime = Field(default_factory=datetime.now)

# --- ★新規追加: Kakeibo (家計簿) ---
class KakeiboTransactionCreate(SQLModel):
    amount: int
    category: str # 例: "食費", "交際費", "固定費", "その他"
    note: Optional[str] = None
    is_fixed_cost: bool = Field(default=False, alias="isFixedCost")

class KakeiboTransaction(KakeiboTransactionCreate, table=True):
    model_config = ConfigDict(populate_by_name=True)
    id: Optional[int] = Field(default=None,primary_key=True)
    user_id: int = Field(default=1, index=True)
    recorded_at: datetime = Field(default_factory=datetime.now)

class KakeiboFixedCostCreate(SQLModel):
    amount: int
    category: str
    note: str
    day_of_month: int = Field(default=1, ge=1, le=31) # 毎月何日に自動記録するか

class KakeiboFixedCost(KakeiboFixedCostCreate, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1, index=True)
    is_active: bool = Field(default=True)

class KakeiboBudgetCreate(SQLModel):
    amount: int
    month: str # 例: "2026-06"

class KakeiboBudget(KakeiboBudgetCreate, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1, index=True)
    recorded_at: datetime = Field(default_factory=datetime.now)

# --- ★新規追加: Thought Dialogue (AI参謀チャット) ---
class ThoughtMessage(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1, index=True)
    role: str # "user" または "assistant"
    content: str
    recorded_at: datetime = Field(default_factory=datetime.now)

# --- ★統合仕様書に基づく新日次ログモデル ---

class ThoughtsLogCreate(SQLModel):
    date: dt_date = Field(default_factory=dt_date.today)
    category: str # 'idea', 'insight', 'doc'
    content: str = Field(max_length=5000)

class ThoughtsLog(ThoughtsLogCreate, table=True):
    __tablename__ = "thoughts_logs"
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1, index=True)
    created_at: datetime = Field(default_factory=datetime.now)
    
    __table_args__ = (
        UniqueConstraint("user_id", "date", "id", name="unique_user_date_thought"),
    )

class StudyPDCALogCreate(SQLModel):
    date: dt_date = Field(default_factory=dt_date.today)
    plan_task: str = Field(max_length=255)
    pomodoro_count: int = Field(default=0)
    learned_check: Optional[str] = Field(default=None, max_length=1000)
    next_action: Optional[str] = Field(default=None, max_length=1000)
    is_success: bool = Field(default=False)

class StudyPDCALog(StudyPDCALogCreate, table=True):
    __tablename__ = "study_pdca_logs"
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1, index=True)
    __table_args__ = (
        UniqueConstraint("user_id", "date", name="unique_user_date_study"),
    )

class FiveAssetsLogCreate(SQLModel):
    date: dt_date = Field(default_factory=dt_date.today)
    noise_expense: int = Field(default=0)
    investment_amount: int = Field(default=0)
    side_income: int = Field(default=0)
    power_memo: Optional[str] = Field(default=None, max_length=500)

class FiveAssetsLog(FiveAssetsLogCreate, table=True):
    __tablename__ = "five_assets_logs"
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1, index=True)
    __table_args__ = (
        UniqueConstraint("user_id", "date", name="unique_user_date_finance"),
    )

class LifeStatusLogCreate(SQLModel):
    date: dt_date = Field(default_factory=dt_date.today)
    sleep_hours: float
    water_intake: float
    exercise_minutes: int = Field(default=0)
    meal_quality: str # 'clean', 'normal', 'noise'
    daily_image: Optional[str] = Field(default=None)

class LifeStatusLog(LifeStatusLogCreate, table=True):
    __tablename__ = "life_status_logs"
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1, index=True)
    __table_args__ = (
        UniqueConstraint("user_id", "date", name="unique_user_date_health"),
    )

class UserCreate(SQLModel):
    username: str = Field(index=True, unique=True)
    email: str = Field(index=True, unique=True)
    password: str

class User(SQLModel, table=True):
    __tablename__ = "users"
    id: Optional[int] = Field(default=None, primary_key=True)
    username: str = Field(index=True, unique=True)
    email: str = Field(index=True, unique=True)
    hashed_password: str
    is_guest: bool = Field(default=False, index=True)
    created_at: datetime = Field(default_factory=datetime.now)


# 認証エンドポイントの試行回数カウンタ（固定ウィンドウ）
class RateLimit(SQLModel, table=True):
    __tablename__ = "rate_limits"
    key: str = Field(primary_key=True)
    window_start: int = Field(index=True)
    hits: int
