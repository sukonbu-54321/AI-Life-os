from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime
from pydantic import ConfigDict

class Health(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    excellent: bool = False
    good: bool = False
    bad: bool = False
    note: Optional[str] = None
    recorded_at: datetime = Field(default_factory=datetime.now)

class Vision(SQLModel, table=True):
    # ★ フロントエンドの camelCase を受け取れるように設定を追加
    model_config = ConfigDict(populate_by_name=True)

    id: Optional[int] = Field(default=None, primary_key=True)
    content: str
    term: str  # 'short', 'medium', 'long'
    desire_level: int = Field(alias="desireLevel")
    recorded_at: datetime = Field(default_factory=datetime.now)

class SelfInvestment(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    activity_name: str # 例: "AWS SAA 学習", "Life-OS 開発"
    duration_minutes: int # 活動時間（分）
    category: str # 例: "学習", "開発", "運動"
    impact_score: float = 0.0001 # 影響度スコア（0.0001 以上の値を設定）
    recorded_at: datetime = Field(default_factory=datetime.now)

class DailyInsight(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    content: str
    action_change: str
    recorded_at: datetime = Field(default_factory=datetime.now)