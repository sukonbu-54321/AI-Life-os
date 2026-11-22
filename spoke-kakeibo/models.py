from sqlmodel import SQLModel, Field, UniqueConstraint
from datetime import datetime, date as dt_date
from typing import Optional
from pydantic import ConfigDict

class KakeiboTransactionCreate(SQLModel):
    amount: int
    category: str  # 例: "食費", "交際費", "固定費", "その他"
    note: Optional[str] = None
    is_fixed_cost: bool = Field(default=False, alias="isFixedCost")

class KakeiboTransaction(KakeiboTransactionCreate, table=True):
    __tablename__ = "kakeibotransaction"
    model_config = ConfigDict(populate_by_name=True)
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1, index=True)
    recorded_at: datetime = Field(default_factory=datetime.now)

class KakeiboFixedCostCreate(SQLModel):
    amount: int
    category: str
    note: str
    day_of_month: int = Field(default=1, ge=1, le=31)

class KakeiboFixedCost(KakeiboFixedCostCreate, table=True):
    __tablename__ = "kakeibofixedcost"
    id: Optional[int] = Field(default=None, primary_key=True)
    is_active: bool = Field(default=True)

class KakeiboBudgetCreate(SQLModel):
    amount: int
    month: str  # 例: "2026-06"

class KakeiboBudget(KakeiboBudgetCreate, table=True):
    __tablename__ = "kakeibobudget"
    id: Optional[int] = Field(default=None, primary_key=True)
    recorded_at: datetime = Field(default_factory=datetime.now)

class FiveAssetsLogCreate(SQLModel):
    user_id: int = Field(default=1, index=True)
    date: dt_date = Field(default_factory=dt_date.today)
    noise_expense: int = Field(default=0)
    investment_amount: int = Field(default=0)
    side_income: int = Field(default=0)
    power_memo: Optional[str] = Field(default=None, max_length=500)

class FiveAssetsLog(FiveAssetsLogCreate, table=True):
    __tablename__ = "five_assets_logs"
    id: Optional[int] = Field(default=None, primary_key=True)
    
    __table_args__ = (
        UniqueConstraint("user_id", "date", name="unique_user_date_finance"),
    )
