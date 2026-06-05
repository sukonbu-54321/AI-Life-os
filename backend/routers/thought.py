from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select
from database import get_session
from models import ThoughtMessage
from services.ai_service import chat_with_ollama
from pydantic import BaseModel

router = APIRouter(prefix="/thought", tags=["Thought"])

class ChatRequest(BaseModel):
    message: str

@router.get("/history")
async def get_thought_history(session: Session = Depends(get_session)):
    try:
        stmt = select(ThoughtMessage).order_by(ThoughtMessage.recorded_at.asc())
        # 最新の15件を取得
        messages = session.exec(stmt).all()
        return {"success": True, "data": messages}
    except Exception as e:
        print(f"Fetch Thought History Error: {e}")
        raise HTTPException(status_code=500, detail="会話履歴の取得に失敗しました。")

@router.post("/chat")
async def post_thought_chat(request: ChatRequest, session: Session = Depends(get_session)):
    try:
        user_message_text = request.message.strip()
        if not user_message_text:
            raise HTTPException(status_code=400, detail="メッセージを入力してください。")

        # 1. ユーザーメッセージをDBに保存
        user_msg = ThoughtMessage(role="user", content=user_message_text)
        session.add(user_msg)
        session.commit()
        session.refresh(user_msg)

        # 2. 直近の会話履歴（最大10件）を取得して Ollama に投げる
        stmt = select(ThoughtMessage).order_by(ThoughtMessage.recorded_at.desc()).limit(11)
        recent_messages = session.exec(stmt).all()
        # 最新が user_msg 自身なので、それより前の履歴を取得するためリバース＆スライス
        recent_messages.reverse()
        history_msgs = recent_messages[:-1] # 最後の要素（今回の発言）を除く履歴

        # 3. AI参謀の回答を生成
        assistant_reply = await chat_with_ollama(history_msgs, user_message_text)

        # 4. AIの回答をDBに保存
        assistant_msg = ThoughtMessage(role="assistant", content=assistant_reply)
        session.add(assistant_msg)
        session.commit()
        session.refresh(assistant_msg)

        # 5. 最新の履歴を含めて返却
        return {
            "success": True,
            "reply": assistant_reply,
            "data": [user_msg, assistant_msg]
        }
    except Exception as e:
        session.rollback()
        print(f"Thought Chat Error: {e}")
        raise HTTPException(status_code=500, detail=f"AI参謀との通信に失敗しました。詳細: {str(e)}")
