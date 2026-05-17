# pyrefly: ignore [missing-import]
from sqlmodel import create_engine, SQLModel, Session

# 【保守性(Maintainability)】環境変数への移行が容易なように定数化
sqlite_file_name = "database.db"
sqlite_url = f"sqlite:///{sqlite_file_name}"

# 【拡張性(Scalability)】将来的にPostgreSQL等へ移行する際も、接続設定の変更だけで済むようORM(SQLModel)で抽象化
# 【可用性(Availability)】FastAPIの並行処理環境でもSQLiteを安全に共有し、リクエスト処理が詰まるのを防ぐ
engine = create_engine(sqlite_url, connect_args={"check_same_thread": False})

def create_db_and_tables():
    SQLModel.metadata.create_all(engine)

# 【保守性(Maintainability)】DB接続・切断のライフサイクルをジェネレータで一元管理し、コネクションの閉じ忘れを防ぐ
def get_session():
    with Session(engine) as session:
        try:
            yield session
        except Exception:
            # 【完全性(Integrity)】API処理中にエラーが発生した場合、途中までのDB変更を無かったことにし(ロールバック)、データの不整合を防ぐ
            session.rollback()
            raise