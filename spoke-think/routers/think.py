from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select
from database import get_session
from models import ThoughtsLog, ThoughtsLogCreate
from services.ai_service import chat_with_ollama
from pydantic import BaseModel
from typing import List
from dependencies import get_current_user_id

router = APIRouter(prefix="/thought", tags=["Thought"])

class ChatMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    message: str
    history: List[ChatMessage] = []

@router.post("/chat")
async def post_thought_chat(request: ChatRequest,user_id: int = Depends(get_current_user_id)):
    try:
        user_message_text = request.message.strip()
        if not user_message_text:
            raise HTTPException(status_code=400, detail="メッセージを入力してください。")

        # Chat history is formatted as a list of dicts for the service
        history_list = [m.model_dump() for m in request.history]
        assistant_reply = await chat_with_ollama(history_list, user_message_text)

        return {
            "success": True,
            "reply": assistant_reply
        }
    except Exception as e:
        print(f"Thought Chat Error: {e}")
        raise HTTPException(status_code=500, detail="AI参謀との通信に失敗しました。")

@router.post("/save", status_code=status.HTTP_201_CREATED)
async def save_thought_document(
    data: ThoughtsLogCreate,
    session: Session = Depends(get_session),
    user_id: int = Depends(get_current_user_id)
):
    try:
        if len(data.content) > 5000:
            raise HTTPException(status_code=400, detail="容量防衛のため、内容は5000文字以下にしてください。")

        db_log = ThoughtsLog.model_validate(data)
        db_log.user_id = user_id
        session.add(db_log)
        session.commit()
        session.refresh(db_log)
        return {"success": True, "data": db_log}
    except HTTPException as he:
        raise he
    except Exception as e:
        session.rollback()
        print(f"Save Thought Document Error: {e}")
        raise HTTPException(status_code=500, detail="思考ログの保存に失敗しました。")

@router.get("/documents")
async def get_saved_documents(session: Session = Depends(get_session),user_id: int = Depends(get_current_user_id)):
    try:
        stmt = select(ThoughtsLog).where(ThoughtsLog.user_id == user_id).order_by(ThoughtsLog.created_at.desc())
        docs = session.exec(stmt).all()
        return {"success": True, "data": docs}
    except Exception as e:
        print(f"Fetch Saved Documents Error: {e}")
        raise HTTPException(status_code=500, detail="保存済みログの取得に失敗しました。")
