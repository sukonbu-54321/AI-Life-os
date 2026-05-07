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
