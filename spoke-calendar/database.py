import os
from pathlib import Path
from dotenv import load_dotenv
from sqlmodel import create_engine, SQLModel, Session

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    # 開発環境で DATABASE_URL が未設定の場合、中央の backend/database.db を共有する
    backend_dir = Path(__file__).resolve().parent.parent / "backend"
    db_path = backend_dir / "database.db"
    DATABASE_URL = f"sqlite:///{db_path.as_posix()}"

# PostgreSQLとSQLiteでは接続オプションが異なるため動的にエンジン設定を切り替え
if DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}
    engine = create_engine(DATABASE_URL, connect_args=connect_args)
else:
    engine = create_engine(
        DATABASE_URL,
        pool_size=5,
        max_overflow=10,
        pool_timeout=30,
        pool_recycle=1800,
        pool_pre_ping=True
    )

def create_db_and_tables():
    SQLModel.metadata.create_all(engine)

def get_session():
    with Session(engine) as session:
        try:
            yield session
        except Exception:
            session.rollback()
            raise
