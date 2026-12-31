# backend/routers/auth.py
import os
import secrets
import uuid
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlmodel import Session, select
from database import get_session
from dependencies import _extract_verified_payload
from models import (
    User, UserCreate,
    Health, Vision, SelfInvestment, DailyInsight,
    CalendarEvent, Routine,
    KakeiboTransaction, KakeiboFixedCost, KakeiboBudget,
    ThoughtMessage, ThoughtsLog, StudyPDCALog, FiveAssetsLog, LifeStatusLog,
)
from utils.auth_helper import hash_password, verify_password, needs_rehash, create_jwt_token
from utils.rate_limit import client_ip, enforce_rate_limit
from pydantic import BaseModel

router = APIRouter(prefix="/auth", tags=["Authentication"])

# ゲストユーザーに紐づく全ユーザーデータテーブル
USER_DATA_MODELS = [
    Health,
    Vision,
    SelfInvestment,
    DailyInsight,
    CalendarEvent,
    Routine,
    KakeiboTransaction,
    KakeiboFixedCost,
    KakeiboBudget,
    ThoughtMessage,
    ThoughtsLog,
    StudyPDCALog,
    FiveAssetsLog,
    LifeStatusLog,
]

GUEST_TTL_HOURS = int(os.getenv("GUEST_SESSION_TTL_HOURS", "24"))


def _delete_user_records(session: Session, user_id: int, include_user: bool = True) -> int:
    """指定ユーザーIDに紐づく全テーブルのレコード（および任意で一時ユーザー本体）を削除する"""
    deleted_count = 0
    for model in USER_DATA_MODELS:
        rows = session.exec(select(model).where(model.user_id == user_id)).all()
        for row in rows:
            session.delete(row)
            deleted_count += 1

    if include_user:
        user_row = session.get(User, user_id)
        if user_row and (user_row.is_guest or user_row.username.startswith("guest_")):
            session.delete(user_row)
            deleted_count += 1

    return deleted_count


def _cleanup_expired_guests(session: Session) -> int:
    """タブ閉じ等でログアウトされず残存した期限切れゲストデータ(デフォルト24時間超)を自動掃除"""
    cutoff = datetime.now() - timedelta(hours=GUEST_TTL_HOURS)
    expired_guests = session.exec(
        select(User).where(User.is_guest == True, User.created_at < cutoff)
    ).all()
    total_deleted = 0
    for guest in expired_guests:
        if guest.id is not None:
            total_deleted += _delete_user_records(session, guest.id)
    if total_deleted > 0:
        session.commit()
    return total_deleted


class LoginRequest(BaseModel):
    username_or_email: str
    password: str


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register_user(data: UserCreate, request: Request, session: Session = Depends(get_session)):
    enforce_rate_limit(session, [
        (f"register:ip:{client_ip(request)}", 5, 3600),
        ("register:all", 30, 3600),
    ])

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
        hashed_password=hashed,
        is_guest=False,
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
async def login_user(data: LoginRequest, request: Request, session: Session = Depends(get_session)):
    # IPを先に判定し、遮断済みの送信元がアカウント・全体の枠を消費しないようにする
    enforce_rate_limit(session, [(f"login:ip:{client_ip(request)}", 20, 900)])

    # ユーザー名、またはメールアドレスのいずれかで検索
    stmt = select(User).where((User.username == data.username_or_email) | (User.email == data.username_or_email))
    user = session.exec(stmt).first()

    # ユーザー名とメールの使い分けで枠が増えないよう、実在ユーザーは user.id で数える
    account = user.id if user else data.username_or_email.strip().lower()
    enforce_rate_limit(session, [
        (f"login:account:{account}", 30, 3600),
        ("login:all", 300, 900),
    ])

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="ユーザー名またはパスワードが正しくありません。"
        )

    # パスワード照合
    if not verify_password(data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="ユーザー名またはパスワードが正しくありません。"
        )

    # 旧反復回数のハッシュでログインした場合は、現行の推奨反復回数（600,000回）へ透過的に再ハッシュ
    if needs_rehash(user.hashed_password):
        try:
            user.hashed_password = hash_password(data.password)
            session.add(user)
            session.commit()
        except Exception as e:
            session.rollback()
            print(f"Password rehash skipped due to error: {e}")

    # JWTアクセストークンの生成 (ペイロードにユーザー名・ユーザーID・ゲストフラグを含める)
    token = create_jwt_token({
        "user_id": user.id,
        "username": user.username,
        "is_guest": bool(user.is_guest),
    })

    return {
        "success": True,
        "token": token,
        "username": user.username,
        "is_guest": bool(user.is_guest),
    }


@router.post("/guest")
async def guest_login(request: Request, session: Session = Depends(get_session)):
    """ゲストログイン: セッションごとに独立した一時ゲストユーザーを発行（通常ユーザーと完全分離）"""
    if os.getenv("DISABLE_GUEST_LOGIN", "false").lower() == "true":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="現在ゲストログインは無効化されています。"
        )

    enforce_rate_limit(session, [
        (f"guest:ip:{client_ip(request)}", 10, 3600),
        ("guest:all", 100, 3600),
    ])

    # 期限切れの古いゲストデータを安全に自動クリーンアップ
    try:
        _cleanup_expired_guests(session)
    except Exception as cleanup_err:
        session.rollback()
        print(f"Expired guest cleanup warning: {cleanup_err}")

    guest_key = f"guest_{uuid.uuid4().hex[:12]}"
    guest_user = User(
        username=guest_key,
        email=f"{guest_key}@guest.local",
        hashed_password=hash_password(secrets.token_urlsafe(16)),
        is_guest=True,
        created_at=datetime.now(),
    )

    try:
        session.add(guest_user)
        session.commit()
        session.refresh(guest_user)
        # 旧DB等から残存した同一 user_id の孤立データを確実にクリーンアップして未入力状態から開始
        if guest_user.id is not None:
            cleaned = _delete_user_records(session, guest_user.id, include_user=False)
            if cleaned > 0:
                session.commit()
    except Exception as e:
        session.rollback()
        print(f"Guest user creation error: {e}")
        raise HTTPException(status_code=500, detail="ゲストセッションの作成に失敗しました。")

    display_name = "Guest"
    token = create_jwt_token({
        "user_id": guest_user.id,
        "username": display_name,
        "is_guest": True,
    })

    return {
        "success": True,
        "token": token,
        "username": display_name,
        "is_guest": True,
    }


@router.post("/guest/logout")
async def guest_logout(request: Request, session: Session = Depends(get_session)):
    """ゲストログアウト時に該当ゲストユーザーに紐づく全DBレコードを一括削除する"""
    payload = _extract_verified_payload(request)
    user_id = int(payload.get("user_id", 0))
    token_is_guest = bool(payload.get("is_guest", False))

    user_row = session.get(User, user_id)
    is_guest_user = token_is_guest or (
        user_row is not None and (user_row.is_guest or user_row.username.startswith("guest_"))
    )

    if not is_guest_user:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="通常ユーザーのデータはこのエンドポイントからは削除できません。"
        )

    try:
        deleted_records = _delete_user_records(session, user_id)
        session.commit()
        return {
            "success": True,
            "message": "ゲストセッションのDBデータをすべて消去しました。",
            "deleted_records": deleted_records,
        }
    except Exception as e:
        session.rollback()
        print(f"Guest logout cleanup error: {e}")
        raise HTTPException(status_code=500, detail="ゲストデータの削除処理に失敗しました。")
