from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select, func
from database import get_session
from models import SelfInvestment, SelfInvestmentCreate, StudyPDCALog, StudyPDCALogCreate
from datetime import date
from typing import Optional
from dependencies import get_current_user_id

router = APIRouter()

@router.post("/self-investment")
async def log_investment(data: SelfInvestmentCreate, session: Session = Depends(get_session),user_id: int = Depends(get_current_user_id)):
    try:
        minutes = data.duration_minutes
        calculated_score = (minutes / 60) * 0.001  # 1時間で0.001%ブースト

        db_Self = SelfInvestment(
            **data.model_dump(),
            user_id=user_id,
            impact_score=calculated_score
        )
        session.add(db_Self)
        session.flush()

        # 連結ロジック: 自己投資が記録されたら、当日のstudy_pdca_logsのpomodoro_countに加算するなどの連動を行う
        # 1ポモドーロ = 25分換算でポモドーロ回数を概算加算
        today = date.today()
        stmt = select(StudyPDCALog).where(StudyPDCALog.user_id == user_id, StudyPDCALog.date == today)
        db_pdca = session.exec(stmt).first()
        
        calculated_pomodoros = max(1, round(minutes / 25))
        if db_pdca:
            db_pdca.pomodoro_count += calculated_pomodoros
            if not db_pdca.plan_task:
                db_pdca.plan_task = data.activity_name
            session.add(db_pdca)
        else:
            db_pdca = StudyPDCALog(
                user_id=user_id,
                date=today,
                plan_task=data.activity_name,
                pomodoro_count=calculated_pomodoros,
                is_success=False
            )
            session.add(db_pdca)
        
        session.commit()
        return {"success": True, "data": data}
    except Exception as e:
        session.rollback()
        print(f"SelfInvestment Save Error: {e}")
        raise HTTPException(status_code=500, detail="記録の保存に失敗しました。")

# 新規追加: 日次PDCAのUpsertエンドポイント
@router.post("/pdca", status_code=status.HTTP_201_CREATED)
async def upsert_pdca(data: StudyPDCALogCreate, session: Session = Depends(get_session),user_id: int = Depends(get_current_user_id)):
    try:
        # 日付とuser_idで既存レコードを検索
        stmt = select(StudyPDCALog).where(
            StudyPDCALog.date == data.date,
            StudyPDCALog.user_id == user_id
        )
        db_pdca = session.exec(stmt).first()

        if db_pdca:
            # 既存レコードの更新
            db_pdca.plan_task = data.plan_task
            db_pdca.pomodoro_count = data.pomodoro_count
            db_pdca.learned_check = data.learned_check
            db_pdca.next_action = data.next_action
            db_pdca.is_success = data.is_success
            session.add(db_pdca)
        else:
            # 新規レコードの登録
            db_pdca = StudyPDCALog.model_validate(data)
            db_pdca.user_id = user_id
            session.add(db_pdca)

        session.commit()
        session.refresh(db_pdca)
        return {"success": True, "data": db_pdca}
    except Exception as e:
        session.rollback()
        print(f"PDCA Upsert Error: {e}")
        raise HTTPException(status_code=500, detail="PDCAの保存に失敗しました。")

@router.get("/self-investment/history")
async def get_investment_history(limit: int = 50, session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    try:
        stmt = (
            select(SelfInvestment)
            .where(SelfInvestment.user_id == user_id)
            .order_by(SelfInvestment.recorded_at.desc())
            .limit(limit)
        )
        items = session.exec(stmt).all()
        return {"success": True, "data": items}
    except Exception as e:
        print(f"Fetch Investment History Error: {e}")
        raise HTTPException(status_code=500, detail="自己投資履歴の取得に失敗しました。")

@router.get("/pdca/history")
async def get_pdca_history(limit: int = 50, session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    try:
        stmt = (
            select(StudyPDCALog)
            .where(StudyPDCALog.user_id == user_id)
            .order_by(StudyPDCALog.date.desc())
            .limit(limit)
        )
        items = session.exec(stmt).all()
        return {"success": True, "data": items}
    except Exception as e:
        print(f"Fetch PDCA History Error: {e}")
        raise HTTPException(status_code=500, detail="PDCA履歴の取得に失敗しました。")

@router.get("/self-investment/xp")
async def get_xp_status(session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    try:
        total_xp = session.exec(select(func.sum(SelfInvestment.impact_score)).where(SelfInvestment.user_id == user_id)).one() or 0.0
        total_minutes = session.exec(select(func.sum(SelfInvestment.duration_minutes)).where(SelfInvestment.user_id == user_id)).one() or 0
        return {"success": True, "total_xp": total_xp, "total_minutes": total_minutes}
    except Exception as e:
        print(f"Fetch XP Status Error: {e}")
        raise HTTPException(status_code=500, detail="XPステータスの取得に失敗しました。")

@router.get("/pdca/total-pomodoros")
async def get_total_pomodoros(start_date: Optional[str] = None, session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    try:
        stmt = select(func.sum(StudyPDCALog.pomodoro_count)).where(StudyPDCALog.user_id == user_id)
        if start_date:
            try:
                parsed_date = date.fromisoformat(start_date)
                stmt = stmt.where(StudyPDCALog.date >= parsed_date)
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid start_date format. Use YYYY-MM-DD.")
        total = session.exec(stmt).one() or 0
        return {"success": True, "total": total}
    except HTTPException as he:
        raise he
    except Exception as e:
        print(f"Fetch Total Pomodoros Error: {e}")
        raise HTTPException(status_code=500, detail="ポモドーロ総数の集計に失敗しました。")