# backend/dependencies.py
import os
from fastapi import Request, HTTPException, status
from utils.auth_helper import decode_jwt_token

def _is_dev_fallback_enabled() -> bool:
    """STRICT_AUTH=true が明示されていない限り、未ログイン/ゲスト利用時のフォールバックを許可"""
    env = os.getenv("ENVIRONMENT", "development").lower()
    if env == "production":
        return False
    strict_auth = os.getenv("STRICT_AUTH", "false").lower() == "true"
    allow_fallback = os.getenv("ALLOW_AUTH_FALLBACK", "false").lower() == "true"
    return not strict_auth and allow_fallback

def _extract_verified_payload(request: Request) -> dict:
    auth_header = request.headers.get("Authorization")
    if auth_header:
        parts = auth_header.split(" ")
        if len(parts) == 2 and parts[0].lower() == "bearer":
            token = parts[1]
            payload = decode_jwt_token(token)
            if payload and "user_id" in payload:
                return payload

    if _is_dev_fallback_enabled():
        return {"user_id": 1, "username": "USER"}

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="認証トークンが無効または不足しています。ログインしてください。",
        headers={"WWW-Authenticate": "Bearer"},
    )

def get_current_user_id(request: Request) -> int:
    """
    HTTPヘッダーの Authorization: Bearer <Token> からJWTトークンを抽出し、
    検証して user_id を返す。正規トークンがない場合は 401 Unauthorized を送出する。
    """
    payload = _extract_verified_payload(request)
    return int(payload.get("user_id", 1))

def get_current_username(request: Request) -> str:
    """
    JWTトークンから認証済みのユーザー名を返す。正規トークンがない場合は 401 Unauthorized を送出する。
    """
    payload = _extract_verified_payload(request)
    return str(payload.get("username", "USER"))
