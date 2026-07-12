# backend/routers/command.py
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from services.ai_service import parse_natural_language_command

router = APIRouter(prefix="/command", tags=["Command Console"])

class CommandRequest(BaseModel):
    query: str

@router.post("/parse")
async def parse_command(data: CommandRequest):
    try:
        parsed_logs = await parse_natural_language_command(data.query)
        return {
            "success": True,
            "logs": parsed_logs
        }
    except Exception as e:
        print(f"Error parsing command: {e}")
        raise HTTPException(status_code=500, detail="コマンドの解析に失敗しました。")
