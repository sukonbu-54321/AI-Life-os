# backend/routers/auth.py
import os
from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select
from database import get_session
from models import User, UserCreate
from utils.auth_helper import hash_password, verify_password, create_jwt_token
from pydantic import BaseModel

router = APIRouter(prefix="/auth", tags=["Authentication"])

class LoginRequest(BaseModel):
    username_or_email: str
    password: str

@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register_user(data: UserCreate, session: Session = Depends(get_session)):
    # 既存の同一ユーザー名・メールアドレスがないか重複チェック
    stmt = select(User).where((User.username == data.username) | (User.email == data.email))
    existing_user = session.exec(stmt).first()
    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="すでに登録されているユーザー名、またはメールアドレスです。"
        )
    
    # パスワードを安全にハッシュ化
    hashed = hash_password(data.password)
    
    # データベースに新規登録
    new_user = User(
        username=data.username,
        email=data.email,
        hashed_password=hashed
    )
    try:
        session.add(new_user)
        session.commit()
        session.refresh(new_user)
        return {
            "success": True,
            "message": "ユーザー登録が完了しました。"
        }
    except Exception as e:
        session.rollback()
        print(f"User registration error: {e}")
        raise HTTPException(status_code=500, detail="ユーザー登録処理に失敗しました。")

@router.post("/login")
async def login_user(data: LoginRequest, session: Session = Depends(get_session)):
    # ユーザー名、またはメールアドレスのいずれかで検索
    stmt = select(User).where((User.username == data.username_or_email) | (User.email == data.username_or_email))
    user = session.exec(stmt).first()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="ユーザー名またはパスワードが正しくありません。"
        )
        
    # パスワード照合
    if not verify_password(data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_410_GONE, # または 401
            detail="ユーザー名またはパスワードが正しくありません。"
        )
    
    # JWTアクセストークンの生成 (ペイロードにユーザー名とユーザーIDを含める)
    token = create_jwt_token({
        "user_id": user.id,
        "username": user.username
    })
    
    return {
        "success": True,
        "token": token,
        "username": user.username
    }

@router.post("/guest")
async def guest_login(session: Session = Depends(get_session)):
    """ローカル開発用のゲストログイン（本番環境では 403 Forbidden で遮断）"""
    if os.getenv("ENVIRONMENT", "development").lower() == "production" and os.getenv("ALLOW_GUEST_LOGIN", "false").lower() != "true":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="本番環境ではゲストログインは無効化されています。"
        )

    # 既存のすこんぶ/ゲストユーザーを取得、なければ作成またはID=1でトークン発行
    stmt = select(User).where((User.username == "すこんぶ") | (User.username == "ゲスト"))
    user = session.exec(stmt).first()
    
    user_id = user.id if user else 1
    username = user.username if user else "すこんぶ"
    
    token = create_jwt_token({
        "user_id": user_id,
        "username": username
    })
    
    return {
        "success": True,
        "token": token,
        "username": username
    }
