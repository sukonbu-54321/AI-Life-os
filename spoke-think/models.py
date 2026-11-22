from sqlmodel import SQLModel, Field, UniqueConstraint
from datetime import datetime, date as dt_date
from typing import Optional

class ThoughtsLogCreate(SQLModel):
    user_id: int = Field(default=1, index=True)
    date: dt_date = Field(default_factory=dt_date.today)
    category: str # 'idea', 'insight', 'doc'
    content: str = Field(max_length=5000)

class ThoughtsLog(ThoughtsLogCreate, table=True):
    __tablename__ = "thoughts_logs"
    id: Optional[int] = Field(default=None, primary_key=True)
    created_at: datetime = Field(default_factory=datetime.now)
    
    __table_args__ = (
        UniqueConstraint("user_id", "date", "id", name="unique_user_date_thought"),
    )
