from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select
from database import get_session
from models import ThoughtsLog, ThoughtsLogCreate
from services.ai_service import chat_with_ollama, verify_alternative_providers
from dependencies import get_current_username,get_current_user_id
from pydantic import BaseModel
from typing import List, Optional
from datetime import date

router = APIRouter(prefix="/thought", tags=["Thought"])

class ChatMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    message: str
    history: List[ChatMessage] = []

@router.post("/chat")
async def post_thought_chat(request: ChatRequest, username: str = Depends(get_current_username)):
    try:
        user_message_text = request.message.strip()
        if not user_message_text:
            raise HTTPException(status_code=400, detail="メッセージを入力してください。")

        # チャットログはDB保存せず、Ollamaの呼び出しに投げ、返答を返すだけ（揮発性保持方針）
        assistant_reply = await chat_with_ollama(request.history, user_message_text, username)

        return {
            "success": True,
            "reply": assistant_reply
        }
    except Exception as e:
        print(f"Thought Chat Error: {e}")
        raise HTTPException(status_code=500, detail="AI参謀との通信に失敗しました。")

# Markdown資料・気づき保存エンドポイント（確定ボタン用）
@router.post("/save", status_code=status.HTTP_201_CREATED)
async def save_thought_document(
    data: ThoughtsLogCreate,
    session: Session = Depends(get_session),
    user_id: int = Depends(get_current_user_id)
):
    try:
        if len(data.content) > 5000:
            raise HTTPException(status_code=400, detail="容量防衛のため、内容は5000文字以下にしてください。")

        # 日付とuser_idで重複がないかチェックする（thoughts_logsは同日内に複数ログ作成可能だが、unique_user_date_thought制約を適用）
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

# 保存済み思考ログの一覧取得
@router.get("/documents")
async def get_saved_documents(session: Session = Depends(get_session),user_id: int = Depends(get_current_user_id)):
    try:
        stmt = select(ThoughtsLog).where(ThoughtsLog.user_id == user_id).order_by(ThoughtsLog.created_at.desc())
        docs = session.exec(stmt).all()
        return {"success": True, "data": docs}
    except Exception as e:
        print(f"Fetch Saved Documents Error: {e}")
        raise HTTPException(status_code=500, detail="保存済みログの取得に失敗しました。")

# AIプロバイダー（プライマリ・代替/フォールバック）の健全性とルーティング状態の検証
@router.get("/status")
async def get_ai_status():
    try:
        report = await verify_alternative_providers()
        return {"success": True, "data": report}
    except Exception as e:
        print(f"Fetch AI Provider Status Error: {e}")
        raise HTTPException(status_code=500, detail="AI状態の検証に失敗しました。")
