from pydantic import BaseModel, Field
from datetime import datetime
from typing import Literal

class VisionCreate(BaseModel):
    content: str = Field(..., description="目標の内容") 

    term: Literal['short', 'medium', 'long']

    desireLevel: int = Field(..., lt=6, description="叶えたい度合い（1~5）")