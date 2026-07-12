# backend/dependencies.py
from fastapi import Request
from utils.auth_helper import decode_jwt_token

def get_current_user_id(request: Request) -> int:
    """
    HTTPヘッダーの Authorization: Bearer <Token> からJWTトークンを抽出し、
    検証して user_id を返す。トークンがない場合は開発用フォールバックとして 1 を返す。
    """
    auth_header = request.headers.get("Authorization")
    if not auth_header:
        return 1
        
    try:
        parts = auth_header.split(" ")
        if len(parts) != 2 or parts[0].lower() != "bearer":
            return 1
        token = parts[1]
        payload = decode_jwt_token(token)
        if not payload:
            return 1
        return int(payload.get("user_id", 1))
    except Exception:
        return 1

def get_current_username(request: Request) -> str:
    """
    JWTトークンから認証済みのユーザー名を返す。トークンがない場合はデフォルトの 'すこんぶ' を返す。
    """
    auth_header = request.headers.get("Authorization")
    if not auth_header:
        return "すこんぶ"
        
    try:
        parts = auth_header.split(" ")
        if len(parts) != 2 or parts[0].lower() != "bearer":
            return "すこんぶ"
        token = parts[1]
        payload = decode_jwt_token(token)
        if not payload:
            return "すこんぶ"
        return str(payload.get("username", "すこんぶ"))
    except Exception:
        return "すこんぶ"
