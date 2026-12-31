"""認証エンドポイント向けの固定ウィンドウ式レート制限。

Lambda はインスタンス間でメモリを共有しないため、カウンタは DB に置く。
"""
import hashlib
import hmac
import time

from fastapi import HTTPException, Request
from sqlalchemy import text
from sqlmodel import Session

from utils.auth_helper import SECRET_KEY

_HIT = text("""
    INSERT INTO rate_limits (key, window_start, hits) VALUES (:key, :start, 1)
    ON CONFLICT (key) DO UPDATE SET
        hits = CASE WHEN rate_limits.window_start = excluded.window_start THEN rate_limits.hits + 1 ELSE 1 END,
        window_start = excluded.window_start
    RETURNING hits
""")


def client_ip(request: Request) -> str:
    """CloudFront が付与する閲覧者アドレスを優先し、無ければ直接の接続元を使う。

    Lambda では main.py の x-origin-verify 検証により CloudFront 経由のリクエストしか届かないため、
    cloudfront-viewer-address は信頼できる。検証を外す変更をする場合は、この前提が崩れることに注意。
    """
    viewer = request.headers.get("cloudfront-viewer-address")
    if viewer:
        return viewer.rsplit(":", 1)[0]
    return request.client.host if request.client else "unknown"


def enforce_rate_limit(session: Session, rules: list[tuple[str, int, int]]) -> None:
    """(キー, 上限, 秒) を順に数え、超えた時点で 429 を返す。"""
    now = int(time.time())
    for name, limit, window in rules:
        # IP やメールアドレスを平文で保存しない
        key = hmac.new(SECRET_KEY.encode(), name.encode(), hashlib.sha256).hexdigest()
        hits = session.execute(_HIT, {"key": key, "start": now - now % window}).scalar_one()
        # 期限切れの行を削除（最長ウィンドウは1時間）
        session.execute(text("DELETE FROM rate_limits WHERE window_start < :old"), {"old": now - 86400})
        session.commit()
        if hits > limit:
            raise HTTPException(
                status_code=429,
                detail="試行回数が上限に達しました。時間をおいて再度お試しください。",
                headers={"Retry-After": str(window - now % window)},
            )
