# backend/utils/auth_helper.py
import hashlib
import hmac
import base64
import json
import time
import os
import secrets
from typing import Optional

ENVIRONMENT = os.getenv("ENVIRONMENT", "development").lower()
SECRET_KEY = os.getenv("JWT_SECRET_KEY")

if not SECRET_KEY:
    if ENVIRONMENT == "production":
        raise RuntimeError("CRITICAL: JWT_SECRET_KEY environment variable is required in production.")
    # ローカル開発環境で未設定の場合のみ、プロセス起動ごとに安全な乱数を動的生成（ハードコード廃止）
    SECRET_KEY = secrets.token_urlsafe(32)

PBKDF2_ITERATIONS = 600000


# --- パスワードハッシュ化 (PBKDF2-HMAC-SHA256: 依存関係ゼロの安全なハッシュ) ---
def hash_password(password: str) -> str:
    # ランダムなソルトの生成 (16バイト)
    salt = os.urandom(16)
    # ハッシュ化の実行 (繰り返し回数: 600,000回 - OWASP推奨基準)
    pwd_hash = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, PBKDF2_ITERATIONS)
    # ソルトとハッシュをbase64エンコードして保存用に結合
    salt_b64 = base64.b64encode(salt).decode('utf-8')
    hash_b64 = base64.b64encode(pwd_hash).decode('utf-8')
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt_b64}${hash_b64}"


def needs_rehash(hashed_value: str) -> bool:
    """保存済みハッシュの反復回数が現在の推奨値未満の場合に True を返す"""
    try:
        parts = hashed_value.split('$')
        if len(parts) != 4 or parts[0] != 'pbkdf2_sha256':
            return True
        return int(parts[1]) < PBKDF2_ITERATIONS
    except Exception:
        return True

def verify_password(password: str, hashed_value: str) -> bool:
    try:
        parts = hashed_value.split('$')
        if len(parts) != 4 or parts[0] != 'pbkdf2_sha256':
            return False
        iterations = int(parts[1])
        salt = base64.b64decode(parts[2])
        original_hash = base64.b64decode(parts[3])
        
        # 入力されたパスワードを同じ条件でハッシュ化して比較
        new_hash = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, iterations)
        return hmac.compare_digest(original_hash, new_hash)
    except Exception as e:
        print(f"Password verification error: {e}")
        return False

# --- カスタムJWTエンコード/デコード (外部ライブラリ依存ゼロ) ---
def base64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode('utf-8').rstrip('=')

def base64url_decode(data: str) -> bytes:
    padding = '=' * (4 - (len(data) % 4))
    return base64.urlsafe_b64decode(data + padding)

def create_jwt_token(payload: dict, expires_in_seconds: int = 86400) -> str:
    # ヘッダーの定義
    header = {"alg": "HS256", "typ": "JWT"}
    # 有効期限の追加
    payload_copy = payload.copy()
    payload_copy["exp"] = int(time.time()) + expires_in_seconds
    
    # Base64url エンコード
    header_json = json.dumps(header, separators=(',', ':')).encode('utf-8')
    payload_json = json.dumps(payload_copy, separators=(',', ':')).encode('utf-8')
    
    segments = [
        base64url_encode(header_json),
        base64url_encode(payload_json)
    ]
    
    # 署名の生成
    signing_input = ".".join(segments).encode('utf-8')
    signature = hmac.new(SECRET_KEY.encode('utf-8'), signing_input, hashlib.sha256).digest()
    segments.append(base64url_encode(signature))
    
    return ".".join(segments)

def decode_jwt_token(token: str) -> Optional[dict]:
    try:
        segments = token.split('.')
        if len(segments) != 3:
            return None
            
        signing_input = ".".join(segments[:2]).encode('utf-8')
        signature = base64url_decode(segments[2])
        
        # 署名の検証
        expected_signature = hmac.new(SECRET_KEY.encode('utf-8'), signing_input, hashlib.sha256).digest()
        if not hmac.compare_digest(signature, expected_signature):
            print("JWT signature mismatch")
            return None
            
        # ペイロードのデコードと期限チェック
        payload_json = base64url_decode(segments[1]).decode('utf-8')
        payload = json.loads(payload_json)
        
        if "exp" in payload and payload["exp"] < int(time.time()):
            print("JWT token expired")
            return None
            
        return payload
    except Exception as e:
        print(f"JWT decode error: {e}")
        return None
