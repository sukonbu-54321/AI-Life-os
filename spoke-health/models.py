from sqlmodel import SQLModel, Field, UniqueConstraint
from datetime import datetime, date as dt_date
from typing import Optional
from pydantic import ConfigDict, model_validator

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
        
        has_sleep = self.sleep_hours is not None or bool(self.sleep_note and self.sleep_note.strip())
        has_morning = bool(self.morning_activity and self.morning_activity.strip())

        if total_inputs > 1:
            raise ValueError('アイコン3種と自由記述のうち、同時に選べるのは1つだけです。')
        if total_inputs == 0 and not has_sleep and not has_morning:
            raise ValueError('健康状態、睡眠、または朝活のいずれかを入力してください。')
        
        return self

class Health(HealthCreate, table=True):
    __tablename__ = "health"
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1, index=True)
    recorded_at: datetime = Field(default_factory=datetime.now)

class LifeStatusLogCreate(SQLModel):
    user_id: int = Field(default=1, index=True)
    date: dt_date = Field(default_factory=dt_date.today)
    sleep_hours: float
    water_intake: float
    exercise_minutes: int = Field(default=0)
    meal_quality: str # 'clean', 'normal', 'noise'
    daily_image: Optional[str] = Field(default=None)

class LifeStatusLog(LifeStatusLogCreate, table=True):
    __tablename__ = "life_status_logs"
    id: Optional[int] = Field(default=None, primary_key=True)
    
    __table_args__ = (
        UniqueConstraint("user_id", "date", name="unique_user_date_health"),
    )

class SelfInvestmentCreate(SQLModel):
    activity_name: str
    duration_minutes: int
    category: str

class SelfInvestment(SelfInvestmentCreate, table=True):
    __tablename__ = "self_investments"
    id: Optional[int] = Field(default=None, primary_key=True)
    impact_score: float = 0.0
    recorded_at: datetime = Field(default_factory=datetime.now)
