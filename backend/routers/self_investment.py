from fastapi import APIRouter, Depends
from sqlmodel import Session
from database import get_session
from models import SelfInvestment

router = APIRouter()

@router.post("/self-investment")
async def log_investment(data: SelfInvestment, session: Session = Depends(get_session)):
    session.add(data)
    session.commit()
    session.refresh(data)
    return {"success": True, "data": data}