# backend/main.py
from dotenv import load_dotenv
load_dotenv()
import hmac
import os
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from routers import health, vision, summary, self_investment, insight, kakeibo, thought, command, auth, calendar
from database import create_db_and_tables

# アプリケーションの立ち上げ
# 【可用性(Availability)】アプリ起動時に自動でDBテーブルを作成し、初期設定漏れを防ぐ設計
@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db_and_tables()
    yield

app = FastAPI(
    title="AI Life-OS API",
    lifespan=lifespan
)

# 【セキュリティ(Security) & 可用性(Availability)】
# 予期せぬ内部例外が発生した際、スタックトレースやDB構造などの内部情報がクライアントへ漏洩するのを防ぐグローバル例外ハンドラー
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    print(f"Unhandled Server Error on {request.method} {request.url.path}: {exc}")
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "detail": "サーバー内部で予期せぬエラーが発生しました。時間をおいて再度お試しください。"
        }
    )

# Create static/uploads directory on startup if it doesn't exist (fallback to /tmp/static on read-only Lambda fs)
static_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
try:
    os.makedirs(os.path.join(static_dir, "uploads"), exist_ok=True)
except OSError:
    static_dir = "/tmp/static"
    os.makedirs(os.path.join(static_dir, "uploads"), exist_ok=True)
app.mount("/static", StaticFiles(directory=static_dir), name="static")

# 【セキュリティ(Security)】Lambda 上では CloudFront 経由のリクエストだけを受け付ける。
# CloudFront がオリジンへ付与する共有ヘッダーを検証し、Function URL の直叩きを遮断する。
# fail-closed: Lambda で秘密値が未設定なら、全リクエストを 403 で拒否する。
ON_LAMBDA = bool(os.getenv("AWS_LAMBDA_FUNCTION_NAME"))
ORIGIN_VERIFY_HEADER = "x-origin-verify"
ORIGIN_VERIFY_SECRET = os.getenv("ORIGIN_VERIFY_SECRET", "")

@app.middleware("http")
async def verify_cloudfront_origin(request: Request, call_next):
    if ON_LAMBDA:
        if not ORIGIN_VERIFY_SECRET:
            print("ORIGIN_VERIFY_SECRET is not set on Lambda: rejecting all requests")
            return JSONResponse(status_code=403, content={"success": False, "detail": "forbidden"})
        provided = request.headers.get(ORIGIN_VERIFY_HEADER, "")
        if not hmac.compare_digest(provided.encode(), ORIGIN_VERIFY_SECRET.encode()):
            return JSONResponse(status_code=403, content={"success": False, "detail": "forbidden"})
    return await call_next(request)

# --- ★ここからCORS設定を追加 ---
# 本番ドメインのハードコードを廃止し、環境変数 ALLOWED_ORIGINS（カンマ区切り）から動的に読み込む
origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

env_origins = os.getenv("ALLOWED_ORIGINS")
if env_origins:
    origins.extend([o.strip() for o in env_origins.split(",") if o.strip()])

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,            # 許可するオリジン（Port 3000 および環境変数指定ドメイン）
    allow_credentials=True,
    allow_methods=["*"],              # 全てのメソッド（GET, POSTなど）を許可
    allow_headers=["*"],              # 全てのヘッダーを許可
)

# 【拡張性(Scalability)】機能ごとにルーターを分割。将来の機能追加時もメインロジックを汚さず、疎結合を維持できる。
# 【拡張性(Scalability)】APIのバージョニング(/v1)を導入。将来の仕様変更時も既存クライアントに影響を与えず並行稼働が可能。
app.include_router(health.router, prefix="/api/v1")
app.include_router(vision.router, prefix="/api/v1")
app.include_router(summary.router, prefix="/api/v1")
app.include_router(self_investment.router, prefix="/api/v1")
app.include_router(insight.router, prefix="/api/v1")
app.include_router(kakeibo.router, prefix="/api/v1")
app.include_router(thought.router, prefix="/api/v1")
app.include_router(command.router, prefix="/api/v1")
app.include_router(auth.router, prefix="/api/v1")
app.include_router(calendar.router, prefix="/api/v1")


@app.get("/")
async def root():
    return {
        "status": "online",
        "system": "AI Life-OS Core",
        "active_modules": ["Summary", "Calendar"]
    }

@app.get("/healthz", tags=["Health Check"])
async def healthz():
    """ロードバランサー・コンテナオーケストレーション用の死活監視（ヘルスチェック）エンドポイント"""
    return {"status": "ok"}

# --- AWS Lambda / Serverless 用エントリポイント ---
import asyncio
from mangum import Mangum

try:
    asyncio.get_running_loop()
except RuntimeError:
    asyncio.set_event_loop(asyncio.new_event_loop())

handler = Mangum(app)
