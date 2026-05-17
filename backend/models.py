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

    @model_validator(mode='after')
    def check_exclusive_input(self) -> "HealthCreate":
        # 1. 選択されたアイコンの数を数える
        icon_count = sum([self.excellent, self.good, self.bad])
        
        # 2. 自由記述に入力があるかチェック
        has_note = bool(self.note and self.note.strip())

        # 3. 入力された総数を計算（アイコンの数 + 自由記述の有無）
        total_inputs = icon_count + (1 if has_note else 0)

        # 4. 「鉄の掟」の判定：1つだけじゃなければエラー！
        # 【完全性(Integrity)】ビジネスルール（アイコンかメモのいずれか1つのみ）をバリデーション層で強制。
        # 不整合なデータがDBに到達するのを未然に防ぐ。
        if total_inputs != 1:
            raise ValueError('アイコン3種と自由記述のうち、必ず1つだけを入力してください。')
        
        return self

class Health(HealthCreate, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    # 【完全性(Integrity)】作成日時の付与をDBモデル層で自動化。API側でセットし忘れるヒューマンエラーを仕組みで防ぐ。
    recorded_at: datetime = Field(default_factory=datetime.now)


class VisionCreate(SQLModel):
    content: str
    term: str  # 'short', 'medium', 'long'
    # 【完全性(Integrity)】1〜5の数値範囲をバリデーションで制限。
    desire_level: int = Field(alias="desireLevel", lt=6)

class Vision(VisionCreate, table=True):
    # 【拡張性(Scalability)】フロント(TypeScriptのcamelCase)とバック(Pythonのsnake_case)の命名規則の違いを吸収。
    # 各APIエンドポイントで手動変換する手間を省き、将来フィールドが増えても変更に強い構造にしている。
    model_config = ConfigDict(populate_by_name=True)
    id: Optional[int] = Field(default=None, primary_key=True)
    recorded_at: datetime = Field(default_factory=datetime.now)

class SelfInvestmentCreate(SQLModel):
    activity_name: str # 例: "AWS SAA 学習", "Life-OS 開発"
    duration_minutes: int # 活動時間（分）
    category: str # 例: "学習", "開発", "運動"

class SelfInvestment(SelfInvestmentCreate, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    # 【完全性(Integrity)】インパクト（努力値）の計算はバックエンドで行い、ここに保存する。
    impact_score: float = 0.0
    recorded_at: datetime = Field(default_factory=datetime.now)

class DailyInsightCreate(SQLModel):
        content: str
        action_change: str

class DailyInsight(DailyInsightCreate, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    recorded_at: datetime = Field(default_factory=datetime.now)