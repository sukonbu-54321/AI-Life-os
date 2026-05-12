# backend/main.py
from fastapi import FastAPI
from routers import health, vision, summary,self_investment,insight
from database import create_db_and_tables
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

# アプリケーションの立ち上げ
@asynccontextmanager
async def lifespan(app: FastAPI):
    # [起動時の処理]
    create_db_and_tables()
    yield
    # [終了時の処理が必要な場合はここに書く]

# 2. lifespanをアプリに登録
app = FastAPI(
    title="AI Life-OS API",
    lifespan=lifespan
    )

# --- ★ここからCORS設定を追加 ---
origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],            # 許可するオリジン（Port 3000）
    allow_credentials=True,
    allow_methods=["*"],              # 全てのメソッド（GET, POSTなど）を許可
    allow_headers=["*"],              # 全てのヘッダーを許可
)

# Router（窓口）をアプリに登録。URLの頭に必ず /api/v1 がつくように設定。追加時は()部分を変えるだけでOK。
app.include_router(health.router, prefix="/api/v1")
app.include_router(vision.router, prefix="/api/v1")
app.include_router(summary.router, prefix="/api/v1")
app.include_router(self_investment.router, prefix="/api/v1")
app.include_router(insight.router, prefix="/api/v1")

@app.get("/")
async def root():
    return {"message": "AI Life-OS Backend is running!"}