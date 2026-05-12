from fastapi import APIRouter, Depends
from sqlmodel import Session
from database import get_session
from models import DailyInsight

router = APIRouter()

@router.post("/insight")
async def record_insight(data: DailyInsight, session: Session = Depends(get_session)):
  session.add(data)
  session.commit()
  session.refresh(data)
  return {"success": True, "data": data}