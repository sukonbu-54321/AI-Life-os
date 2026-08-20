# backend/main.py
from dotenv import  load_dotenv
load_dotenv()
from fastapi import FastAPI
from routers import health, vision, summary, self_investment, insight, kakeibo, thought, command, auth, calendar
from database import create_db_and_tables
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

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

from fastapi.staticfiles import StaticFiles
import os

# Create static/uploads directory on startup if it doesn't exist
static_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
os.makedirs(os.path.join(static_dir, "uploads"), exist_ok=True)
app.mount("/static", StaticFiles(directory=static_dir), name="static")

# --- ★ここからCORS設定を追加 ---
import os

origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "https://d1ypxbw5rwfpjl.cloudfront.net",
]

env_origins = os.getenv("ALLOWED_ORIGINS")
if env_origins:
    origins.extend([o.strip() for o in env_origins.split(",") if o.strip()])

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,            # 許可するオリジン（Port 3000）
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