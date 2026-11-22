import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Optional
from fastapi import Request, HTTPException, status
ENVIRONMENT = os.getenv("ENVIRONMENT", "development").lower()
SECRET_KEY = os.getenv("JWT_SECRET_KEY")
# 開発環境で未設定時はプロセスごとに乱数生成（本番では必須）
if not SECRET_KEY:
    if ENVIRONMENT == "production":
        raise RuntimeError("CRITICAL: JWT_SECRET_KEY environment variable is required in production.")
    SECRET_KEY = secrets.token_urlsafe(32)
def _base64url_decode(data: str) -> bytes:
    """Base64URL デコード（パディング補正）"""
    padding = '=' * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)
def _decode_jwt_token(token: str) -> Optional[dict]:
    """JWT の署名検証と有効期限チェック"""
    try:
        segments = token.split('.')
        if len(segments) != 3:
            return None
        signing_input = ".".join(segments[:2]).encode('utf-8')
        signature = _base64url_decode(segments[2])
        expected_signature = hmac.new(SECRET_KEY.encode('utf-8'), signing_input, hashlib.sha256).digest()
        
        # タイミング攻撃を防ぐため hmac.compare_digest で比較
        if not hmac.compare_digest(signature, expected_signature):
            return None
        
        payload = json.loads(_base64url_decode(segments[1]).decode('utf-8'))
        if "exp" in payload and payload["exp"] < int(time.time()):
            return None
        return payload
    except Exception:
        return None
def _is_dev_fallback_enabled() -> bool:
    """本番環境では絶対にフォールバックを許可しない"""
    if ENVIRONMENT == "production":
        return False
    strict_auth = os.getenv("STRICT_AUTH", "false").lower() == "true"
    allow_fallback = os.getenv("ALLOW_AUTH_FALLBACK", "false").lower() == "true"
    return not strict_auth and allow_fallback
def get_current_user_id(request: Request) -> int:
    """
    Authorization: Bearer <Token> を検証してログインユーザーIDを返却する。
    無効または未認証の場合は 401 Unauthorized を送出。
    """
    auth_header = request.headers.get("Authorization")
    if auth_header:
        parts = auth_header.split(" ")
        if len(parts) == 2 and parts[0].lower() == "bearer":
            payload = _decode_jwt_token(parts[1])
            if payload and "user_id" in payload:
                return int(payload["user_id"])
    # 開発環境でのみフォールバックを許可
    if _is_dev_fallback_enabled():
        return 1
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="認証トークンが無効または不足しています。ログインしてください。",
        headers={"WWW-Authenticate": "Bearer"},
    )