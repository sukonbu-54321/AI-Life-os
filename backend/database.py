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

_db_initialized = False

def create_db_and_tables():
    global _db_initialized
    if _db_initialized and not DATABASE_URL.startswith("sqlite"):
        return
    import time
    max_retries = int(os.getenv("DB_CONNECT_RETRIES", "5"))
    retry_delay = float(os.getenv("DB_CONNECT_RETRY_DELAY", "2.0"))
    backoff_factor = float(os.getenv("DB_CONNECT_BACKOFF_FACTOR", "2.0"))

    for attempt in range(1, max_retries + 1):
        try:
            SQLModel.metadata.create_all(engine)
            migrate_database()
            _db_initialized = True
            break
        except Exception as e:
            if attempt == max_retries:
                print(f"Database connection failed after {max_retries} attempts: {e}")
                raise e
            print(f"Database connection attempt {attempt} failed. Retrying in {retry_delay}s... Error: {e}")
            time.sleep(retry_delay)
            retry_delay *= backoff_factor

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
                if 'sleep_hours' not in columns:
                    conn.execute(text("ALTER TABLE health ADD COLUMN sleep_hours FLOAT"))
                    modified = True
                if modified:
                    conn.commit()
                    print("health テーブルのスキーマ移行が正常に完了しました。")

        # Clean up '(自動記録)' and '（自動記録）' suffixes from fixed costs and transactions
        for table in ['kakeibofixedcost', 'kakeibotransaction']:
            if table in inspector.get_table_names():
                with engine.connect() as conn:
                    conn.execute(text(f"UPDATE {table} SET note = REPLACE(note, '（自動記録）', '')"))
                    conn.execute(text(f"UPDATE {table} SET note = REPLACE(note, '(自動記録)', '')"))
                    conn.execute(text(f"UPDATE {table} SET note = TRIM(note)"))
                    conn.commit()
        
        if 'vision' in inspector.get_table_names():
            columns = [col['name'] for col in inspector.get_columns('vision')]
            with engine.connect() as conn:
                modified = False
                if 'is_active' not in columns:
                    conn.execute(text("ALTER TABLE vision ADD COLUMN is_active BOOLEAN DEFAULT TRUE"))
                    modified = True
                if modified:
                    conn.commit()
                    print("vision テーブルのスキーマ移行が正常に完了しました。")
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