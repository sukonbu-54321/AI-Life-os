# backend/main.py
from fastapi import FastAPI
from routers import health, vision
from fastapi.middleware.cors import CORSMiddleware

# アプリケーションの立ち上げ
app = FastAPI(title="AI Life-OS API")

# CORSミドルウェアを追加
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Router（窓口）をアプリに登録。URLの頭に必ず /api/v1 がつくように設定。追加時は()部分を変えるだけでOK。
app.include_router(health.router, prefix="/api/v1")
app.include_router(vision.router, prefix="/api/v1")

@app.get("/")
async def root():
    return {"message": "AI Life-OS Backend is running!"}