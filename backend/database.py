import os
from sqlmodel import create_engine, SQLModel, Session

# 【保守性(Maintainability) & 拡張性(Scalability)】
# 環境変数 DATABASE_URL が設定されている場合はそれを使用し、
# 設定されていない場合は従来の SQLite (sqlite:///database.db) に安全にフォールバックします。
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///database.db")

# 【可用性(Availability) & 拡張性】
# PostgreSQLとSQLiteでは接続オプションが異なるため、URLの種類に応じて動的にエンジン設定を切り替えます。
if DATABASE_URL.startswith("sqlite"):
    # SQLite専用設定（並行処理のためのチェック回避）
    connect_args = {"check_same_thread": False}
    engine = create_engine(DATABASE_URL, connect_args=connect_args)
else:
    # PostgreSQL等本番RDB用の設定（コネクション切断対策のpre_pingを有効化し、プール設定を最適化）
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
    migrate_database()

def migrate_database():
    from sqlalchemy import inspect, text
    try:
        inspector = inspect(engine)
        if 'health' in inspector.get_table_names():
            columns = [col['name'] for col in inspector.get_columns('health')]
            with engine.connect() as conn:
                modified = False
                if 'sleep_score' not in columns:
                    conn.execute(text("ALTER TABLE health ADD COLUMN sleep_score INTEGER"))
                    modified = True
                if 'sleep_note' not in columns:
                    conn.execute(text("ALTER TABLE health ADD COLUMN sleep_note VARCHAR"))
                    modified = True
                if 'morning_activity' not in columns:
                    conn.execute(text("ALTER TABLE health ADD COLUMN morning_activity VARCHAR"))
                    modified = True
                if modified:
                    conn.commit()
                    print("health テーブルのスキーマ移行が正常に完了しました。")
    except Exception as e:
        print(f"スキーマ移行警告: {e}")


# 【保守性(Maintainability)】DB接続・切断のライフサイクルをジェネレータで一元管理し、コネクションの閉じ忘れを防ぐ
def get_session():
    with Session(engine) as session:
        try:
            yield session
        except Exception:
            # 【完全性(Integrity)】API処理中にエラーが発生した場合、途中までのDB変更を無かったことにし(ロールバック)、データの不整合を防ぐ
            session.rollback()
            raise