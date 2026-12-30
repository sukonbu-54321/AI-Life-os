from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Request
from fastapi.responses import FileResponse, Response
from sqlmodel import Session, select
from database import get_session
from models import Health, HealthCreate, LifeStatusLog, LifeStatusLogCreate
from services.health_service import generate_action_recommendation
from pydantic import BaseModel
from datetime import date, datetime
import base64
import uuid
import os
import re
from urllib.parse import urlparse
from typing import Optional
from dependencies import get_current_user_id
router = APIRouter()

# 既存の詳細レコード用
@router.post("/health")
async def record_health(health_data: HealthCreate, session: Session = Depends(get_session),user_id: int = Depends(get_current_user_id)):
    try:
        db_health = Health.model_validate(health_data)
        db_health.user_id = user_id
        session.add(db_health)
        # flush により、メモリ上で ID や recorded_at を確定させる（トランザクションは未コミット）
        session.flush()

        recommendation = generate_action_recommendation(health_data)

        if db_health.morning_activity and db_health.morning_activity.strip():
            activity = db_health.morning_activity.strip()
            category = "運動"
            if any(k in activity for k in ["勉強", "読書", "資格", "開発", "コード", "学習", "本"]):
                category = "学習"
            elif not any(k in activity for k in ["ジム", "走", "ラン", "運動", "トレ", "ワークアウト"]):
                category = "開発"

            from models import SelfInvestment
            linkage_invest = SelfInvestment(
                user_id=user_id,
                activity_name=f"朝活連動: {activity}",
                duration_minutes=60,
                category=category,
                impact_score=0.001,
                recorded_at=db_health.recorded_at
            )
            session.add(linkage_invest)

        # 連結ロジック: Health詳細ログが作成されたら、当日の life_status_logs も更新する
        today = date.today()
        stmt = select(LifeStatusLog).where(LifeStatusLog.user_id == user_id, LifeStatusLog.date == today)
        db_status = session.exec(stmt).first()
        
        # 睡眠時間の自動抽出・マッピング
        sleep_h = health_data.sleep_hours if (health_data.sleep_hours is not None) else 7.0
        
        if db_status:
            db_status.sleep_hours = sleep_h
            if health_data.morning_activity:
                db_status.exercise_minutes = max(db_status.exercise_minutes, 30) # 朝活がある場合は運動に換算
            session.add(db_status)
        else:
            db_status = LifeStatusLog(
                user_id=user_id,
                date=today,
                sleep_hours=sleep_h,
                water_intake=2.0, # デフォルト
                exercise_minutes=30 if health_data.morning_activity else 0,
                meal_quality="normal"
            )
            session.add(db_status)
        
        # すべての更新処理が完了した段階で1回だけコミット（アトミック性の確保）
        session.commit()
        session.refresh(db_health)

        return {
            "success": True,
            "data": {
                "id": db_health.id,
                "excellent": db_health.excellent,
                "good": db_health.good,
                "bad": db_health.bad,
                "note": db_health.note,
                "sleep_hours": db_health.sleep_hours,
                "sleep_note": db_health.sleep_note,
                "morning_activity": db_health.morning_activity,
                "recorded_at": db_health.recorded_at.isoformat() if db_health.recorded_at else None,
                "recommendation": recommendation
            }
        }
    except Exception as e:
        session.rollback()
        print(f"Health Save Error: {e}")
        raise HTTPException(status_code=500, detail="健康記録の保存に失敗しました。")

# 新規追加用: フロントエンド画像アップロード対応のPydanticモデル
class LifeStatusLogUpload(BaseModel):
    date: date
    sleep_hours: float
    water_intake: float
    exercise_minutes: int
    meal_quality: str
    daily_image: Optional[str] = None  # URL string

# 画像ファイル保存用ディレクトリ設定 (backend/static/uploads)
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UPLOAD_DIR = os.path.join(BASE_DIR, "static", "uploads")
try:
    os.makedirs(UPLOAD_DIR, exist_ok=True)
except OSError:
    UPLOAD_DIR = "/tmp/static/uploads"
    os.makedirs(UPLOAD_DIR, exist_ok=True)

@router.post("/status/upload-image")
async def upload_status_image(request: Request, file: UploadFile = File(...),user_id: int = Depends(get_current_user_id)):
    try:
        # Read file contents to validate size
        contents = await file.read()
        if len(contents) > 150 * 1024:
            raise HTTPException(
                status_code=400, 
                detail="画像のファイルサイズは150KB以下に制限されています。"
            )
        
        # Validate format
        ext = os.path.splitext(file.filename)[1]
        if ext.lower() not in [".jpg", ".jpeg", ".png", ".webp", ".gif"]:
            raise HTTPException(
                status_code=400,
                detail="許可されていない画像形式です。"
            )
        
        filename = f"{uuid.uuid4().hex}{ext}"
        filepath = os.path.join(UPLOAD_DIR, filename)
        
        with open(filepath, "wb") as f:
            f.write(contents)
            
        base_url = str(request.base_url).rstrip('/')
        url = f"{base_url}/static/uploads/{filename}"
        return {"success": True, "image_url": url}
    except HTTPException as he:
        raise he
    except Exception as e:
        print(f"Image Upload Error: {e}")
        raise HTTPException(status_code=500, detail="画像のアップロードに失敗しました。")

# 新規追加: 1日1行健康ログのUpsertエンドポイント (URL保存対応)
@router.post("/status", status_code=status.HTTP_201_CREATED)
async def upsert_life_status(data: LifeStatusLogUpload, session: Session = Depends(get_session),user_id: int = Depends(get_current_user_id)):
    try:
        stmt = select(LifeStatusLog).where(
            LifeStatusLog.date == data.date,
            LifeStatusLog.user_id == user_id
        )
        db_status = session.exec(stmt).first()

        if db_status:
            db_status.sleep_hours = data.sleep_hours
            db_status.water_intake = data.water_intake
            db_status.exercise_minutes = data.exercise_minutes
            db_status.meal_quality = data.meal_quality
            if data.daily_image is not None:
                db_status.daily_image = data.daily_image
            session.add(db_status)
        else:
            db_status = LifeStatusLog(
                user_id=user_id,
                date=data.date,
                sleep_hours=data.sleep_hours,
                water_intake=data.water_intake,
                exercise_minutes=data.exercise_minutes,
                meal_quality=data.meal_quality,
                daily_image=data.daily_image
            )
            session.add(db_status)

        session.commit()
        session.refresh(db_status)

        # 脳バフ状態の判定値を返却
        brain_buff = (
            db_status.sleep_hours >= 7.0 and 
            db_status.water_intake >= 2.0 and 
            db_status.meal_quality == "clean"
        )

        return {
            "success": True, 
            "data": {
                "id": db_status.id,
                "date": db_status.date.isoformat(),
                "sleep_hours": db_status.sleep_hours,
                "water_intake": db_status.water_intake,
                "exercise_minutes": db_status.exercise_minutes,
                "meal_quality": db_status.meal_quality,
                "has_image": db_status.daily_image is not None,
                "brain_buff": brain_buff
            }
        }
    except HTTPException as he:
        raise he
    except Exception as e:
        session.rollback()
        print(f"LifeStatus Upsert Error: {e}")
        raise HTTPException(status_code=500, detail="ライフログの保存に失敗しました。")

# 画像バイナリデータの読み込みエンドポイント（リダイレクト対応）
# 画像本体を返す（本人のみ）。保存値は任意の文字列になり得るため、リダイレクトや外部取得は行わない。
IMAGE_HEADERS = {"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"}
DATA_URL_PATTERN = re.compile(r"data:(image/(?:jpeg|png|webp|gif));base64,(.+)", re.DOTALL)
UPLOADED_PATH_PATTERN = re.compile(r"/static/uploads/([0-9a-f]{32}\.(?:jpg|jpeg|png|webp|gif))", re.IGNORECASE)

@router.get("/status/image/{log_id}")
async def get_daily_image(log_id: int, session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    not_found = HTTPException(status_code=404, detail="Image not found")
    db_status = session.exec(
        select(LifeStatusLog).where(LifeStatusLog.id == log_id, LifeStatusLog.user_id == user_id)
    ).first()
    if not db_status or not db_status.daily_image:
        raise not_found

    # 健康ページから保存された Base64 画像
    data_url = DATA_URL_PATTERN.fullmatch(db_status.daily_image)
    if data_url:
        try:
            content = base64.b64decode(data_url.group(2), validate=True)
        except ValueError:
            raise not_found
        return Response(content=content, media_type=data_url.group(1), headers=IMAGE_HEADERS)

    # upload-image で保存されたファイル（ホスト部は信用せず、ファイル名だけを使う）
    try:
        uploaded = UPLOADED_PATH_PATTERN.fullmatch(urlparse(db_status.daily_image).path)
    except ValueError:
        raise not_found
    if uploaded:
        filepath = os.path.join(UPLOAD_DIR, uploaded.group(1))
        if os.path.isfile(filepath):
            return FileResponse(filepath, headers=IMAGE_HEADERS)
    raise not_found

@router.get("/status/history")
async def get_status_history(limit: int = 50, session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    try:
        stmt = (
            select(LifeStatusLog)
            .where(LifeStatusLog.user_id == user_id)
            .order_by(LifeStatusLog.date.desc())
            .limit(limit)
        )
        items = session.exec(stmt).all()

        history_list = []
        for item in items:
            history_list.append({
                "id": item.id,
                "user_id": item.user_id,
                "date": item.date.isoformat(),
                "sleep_hours": item.sleep_hours,
                "water_intake": item.water_intake,
                "exercise_minutes": item.exercise_minutes,
                "meal_quality": item.meal_quality,
                "has_image": item.daily_image is not None,
            })
        return {"success": True, "data": history_list}
    except Exception as e:
        print(f"Get Status History Error: {e}")
        raise HTTPException(status_code=500, detail="ステータス履歴の取得に失敗しました。")
