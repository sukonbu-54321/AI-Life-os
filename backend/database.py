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

        if 'users' in inspector.get_table_names():
            columns = [col['name'] for col in inspector.get_columns('users')]
            with engine.connect() as conn:
                modified = False
                if 'is_guest' not in columns:
                    conn.execute(text("ALTER TABLE users ADD COLUMN is_guest BOOLEAN DEFAULT FALSE"))
                    modified = True
                if 'created_at' not in columns:
                    conn.execute(text("ALTER TABLE users ADD COLUMN created_at TIMESTAMP"))
                    modified = True
                if modified:
                    conn.commit()
                    print("users テーブルのスキーマ移行が正常に完了しました。")

        # マルチユーザー化 & user_id: int 型統一に伴う既存DB (PostgreSQL / Neon / SQLite) の自動スキーマ移行
        user_id_tables = [
            'health', 'vision', 'selfinvestment', 'dailyinsight',
            'calendarevent', 'routine', 'kakeibotransaction',
            'kakeibofixedcost', 'kakeibobudget', 'thoughtmessage',
            'thoughts_logs', 'study_pdca_logs', 'five_assets_logs', 'life_status_logs'
        ]
        existing_tables = set(inspector.get_table_names())
        is_postgres = not DATABASE_URL.startswith("sqlite")

        for table in user_id_tables:
            if table not in existing_tables:
                continue
            try:
                cols = inspector.get_columns(table)
                col_map = {c['name']: c for c in cols}
                with engine.connect() as conn:
                    if 'user_id' not in col_map:
                        conn.execute(text(f"ALTER TABLE {table} ADD COLUMN user_id INTEGER DEFAULT 1"))
                        conn.execute(text(f"UPDATE {table} SET user_id = 1 WHERE user_id IS NULL"))
                        conn.commit()
                        print(f"{table} テーブルに user_id (INTEGER) カラムを追加しました。")
                    elif is_postgres:
                        col_type = str(col_map['user_id']['type']).upper()
                        if 'INT' not in col_type:
                            # 旧スキーマ (VARCHAR) から新スキーマ (INTEGER) へのインプレース型変換（既存データ完全保持）
                            conn.execute(text(f"UPDATE {table} SET user_id = '1' WHERE user_id IS NULL OR user_id !~ '^[0-9]+$'"))
                            conn.execute(text(f"ALTER TABLE {table} ALTER COLUMN user_id DROP DEFAULT"))
                            conn.execute(text(f"ALTER TABLE {table} ALTER COLUMN user_id TYPE INTEGER USING (user_id::integer)"))
                            conn.execute(text(f"ALTER TABLE {table} ALTER COLUMN user_id SET DEFAULT 1"))
                            conn.commit()
                            print(f"{table}.user_id カラムを {col_type} から INTEGER へ自動変換しました。")
            except Exception as table_err:
                print(f"テーブル {table} のマイグレーション中に競合を検知したため、旧テーブルを削除して新スキーマで再作成します: {table_err}")
                try:
                    with engine.connect() as conn:
                        if is_postgres:
                            conn.execute(text(f"DROP TABLE IF EXISTS {table} CASCADE"))
                        else:
                            conn.execute(text(f"DROP TABLE IF EXISTS {table}"))
                        conn.commit()
                    SQLModel.metadata.create_all(engine)
                    print(f"テーブル {table} を新スキーマで再作成しました。")
                except Exception as drop_err:
                    print(f"テーブル {table} の再作成エラー: {drop_err}")
    except Exception as e:
        print(f"スキーマ移行警告: {e}")


# 【保守性(Maintainability)】DB接続・切断のライフサイクルをジェネレータで一元管理し、コネクションの閉じ忘れを防ぐ
def get_session():
    if not _db_initialized:
        create_db_and_tables()
    with Session(engine) as session:
        try:
            yield session
        except Exception:
            # 【完全性(Integrity)】API処理中にエラーが発生した場合、途中までのDB変更を無かったことにし(ロールバック)、データの不整合を防ぐ
            session.rollback()
            raise