from sqlmodel import SQLModel, Field, UniqueConstraint
from datetime import datetime, date as dt_date
from typing import Optional

class SelfInvestmentCreate(SQLModel):
    activity_name: str
    duration_minutes: int
    category: str

class SelfInvestment(SelfInvestmentCreate, table=True):
    __tablename__ = "self_investments"
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1, index=True)
    impact_score: float = 0.0
    recorded_at: datetime = Field(default_factory=datetime.now)

class StudyPDCALogCreate(SQLModel):
    user_id: int = Field(default=1, index=True)
    date: dt_date = Field(default_factory=dt_date.today)
    plan_task: str = Field(max_length=255)
    pomodoro_count: int = Field(default=0)
    learned_check: Optional[str] = Field(default=None, max_length=1000)
    next_action: Optional[str] = Field(default=None, max_length=1000)
    is_success: bool = Field(default=False)

class StudyPDCALog(StudyPDCALogCreate, table=True):
    __tablename__ = "study_pdca_logs"
    id: Optional[int] = Field(default=None, primary_key=True)
    
    __table_args__ = (
        UniqueConstraint("user_id", "date", name="unique_user_date_study"),
    )
