# backend/schemas/health.py
from pydantic import BaseModel, model_validator
from typing import Optional
from datetime import datetime

class HealthCreate(BaseModel):
    # アイコン3種のフラグ（選ばれたものだけTrueになる想定）
    excellent: bool = False
    good: bool = False
    bad: bool = False
    
    # 自由記述欄
    note: Optional[str] = None

    @model_validator(mode='after')
    def check_exclusive_input(self) -> 'HealthCreate':
        # 1. 選択されたアイコンの数を数える
        icon_count = sum([self.excellent, self.good, self.bad])
        
        # 2. 自由記述に入力があるかチェック
        has_note = bool(self.note and self.note.strip())

        # 3. 入力された総数を計算（アイコンの数 + 自由記述の有無）
        total_inputs = icon_count + (1 if has_note else 0)

        # 4. 「鉄の掟」の判定：1つだけじゃなければエラー！
        if total_inputs != 1:
            raise ValueError('アイコン3種と自由記述のうち、必ず1つだけを入力してください。')
        
        return self