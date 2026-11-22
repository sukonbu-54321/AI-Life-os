from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime

class CalendarEventCreate(SQLModel):
    title: str
    description: Optional[str] = None
    start_time: datetime
    end_time: datetime
    is_completed: bool = False
    type: str = Field(default="event")
    repeat: str = Field(default="none")

class CalendarEvent(CalendarEventCreate, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1, index=True)
    recorded_at: datetime = Field(default_factory=datetime.now)

class RoutineCreate(SQLModel):
    title: str
    target_hour: int = Field(default=9)     # 🌟何時に実行するか（0〜23）
    is_completed_today: bool = False
    streak_days: int = 0

class Routine(RoutineCreate, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1)         # 共通管理者ID: 1
    updated_at: datetime = Field(default_factory=datetime.now)
