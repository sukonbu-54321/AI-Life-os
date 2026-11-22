from fastapi import APIRouter, Depends, HTTPException, status
# pyrefly: ignore [missing-import]
from sqlmodel import Session, select
from typing import List, Optional
from database import get_session
from datetime import datetime
from models import CalendarEvent, CalendarEventCreate, Routine, RoutineCreate
from dependencies import get_current_user_id

router = APIRouter(prefix="/calendar", tags=["Calendar"])

@router.post("", response_model=CalendarEvent, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=CalendarEvent, status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def create_event(event_data: CalendarEventCreate, session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    """イベントの新規登録（末尾スラッシュ有無による307リダイレクトループ防止のため両方対応）"""
    db_event = CalendarEvent.model_validate(event_data)
    db_event.user_id = user_id
    session.add(db_event)
    try:
        session.commit()
        session.refresh(db_event)
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail="Database transaction failed")
    return db_event

@router.get("", response_model=List[CalendarEvent])
@router.get("/", response_model=List[CalendarEvent], include_in_schema=False)
async def get_events(
    start_date: Optional[str] = None, 
    end_date: Optional[str] = None, 
    session: Session = Depends(get_session),
    user_id: int = Depends(get_current_user_id)
):
    """イベントの取得（期間指定可能に拡張・末尾スラッシュ有無の両方に対応）"""
    statement = select(CalendarEvent).where(CalendarEvent.user_id == user_id)
    if start_date:
        statement = statement.where(CalendarEvent.start_time >= start_date)
    if end_date:
        statement = statement.where(CalendarEvent.end_time <= end_date)
    statement = statement.order_by(CalendarEvent.start_time.asc())
    try:
        events = session.exec(statement).all()
        return events
    except Exception as e:
        raise HTTPException(status_code=500, detail="Failed to fetch events")

@router.patch("/{event_id}", response_model=CalendarEvent)
async def toggle_event_status(event_id: int, session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    """イベントの完了フラグを反転（ボーナス進捗のトリガー）"""
    stmt = select(CalendarEvent).where(CalendarEvent.id == event_id, CalendarEvent.user_id == user_id)
    db_event = session.exec(stmt).first()
    if not db_event:
        raise HTTPException(status_code=404, detail="Event not found")
    if db_event.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="このイベントを操作する権限がありません。")
    db_event.is_completed = not db_event.is_completed
    session.add(db_event)
    try:
        session.commit()
        session.refresh(db_event)
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail="Failed to update event status")
    return db_event

@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_event(event_id: int, session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    """イベントの削除"""

    stmt = select(CalendarEvent).where(CalendarEvent.id == event_id, CalendarEvent.user_id == user_id)
    db_event = session.exec(stmt).first()
    if not db_event:
        raise HTTPException(status_code=404, detail="Event not found")
    if db_event.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="このイベントを削除する権限がありません。")
    session.delete(db_event)
    try:
        session.commit()
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail="Failed to delete event")
    return None

@router.put("/{event_id}", response_model=CalendarEvent)
async def update_event(event_id: int, event_data: CalendarEventCreate, session: Session = Depends(get_session),user_id: int = Depends(get_current_user_id)):
    """イベントの更新（安全なデータ変更）"""
    stmt = select(CalendarEvent).where(CalendarEvent.id == event_id, CalendarEvent.user_id == user_id)
    db_event = session.exec(stmt).first()
    if not db_event:
        raise HTTPException(status_code=404, detail="Event not found")
    if db_event.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="このイベントを更新する権限がありません。")
    
    update_data = event_data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_event, key, value)
        
    session.add(db_event)
    try:
        session.commit()
        session.refresh(db_event)
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail="Failed to update event")
    return db_event

@router.get("/routines", response_model=List[Routine])
async def get_routines(session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    """時間帯順にすべてのルーティンを取得"""
    statement = select(Routine).where(Routine.user_id == user_id).order_by(Routine.target_hour.asc())
    try:
        routines = session.exec(statement).all()
        today_date = datetime.now().date()
        changed = False
        for r in routines:
            if r.updated_at.date() != today_date:
                r.is_completed_today = False
                r.updated_at = datetime.now()
                session.add(r)
                changed = True
        if changed:
            session.commit()
            routines = session.exec(statement).all()
        return routines
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail="Failed to fetch routines")

@router.post("/routines", response_model=Routine)
async def create_routine(routine_data: RoutineCreate, session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    """新規タイムラインルーティンの策定"""
    db_routine = Routine.model_validate(routine_data)
    db_routine.user_id = user_id
    session.add(db_routine)
    try:
        session.commit()
        session.refresh(db_routine)
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail="Failed to create routine")
    return db_routine

@router.patch("/routines/{routine_id}/check", response_model=Routine)
async def toggle_routine_check(routine_id: int, session: Session = Depends(get_session),user_id: int = Depends(get_current_user_id)):
    """ルーティンの完了チェック（継続日数の増減）"""
    stmt = select(Routine).where(Routine.id == routine_id, Routine.user_id == user_id)
    db_routine = session.exec(stmt).first()
    if not db_routine:
        raise HTTPException(status_code=404, detail="Routine not found")
    if db_routine.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="このイベントを完了する権限がありません。")
    
    db_routine.is_completed_today = not db_routine.is_completed_today
    if db_routine.is_completed_today:
        db_routine.streak_days += 1  # 継続日数カウントアップ！
    else:
        db_routine.streak_days = max(0, db_routine.streak_days - 1)
        
    db_routine.updated_at = datetime.now()
    session.add(db_routine)
    try:
        session.commit()
        session.refresh(db_routine)
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail="Failed to update routine status")
    return db_routine

@router.delete("/routines/{routine_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_routine(routine_id: int, session: Session = Depends(get_session),user_id: int = Depends(get_current_user_id)):
    """ルーティンの削除"""
    stmt = select(Routine).where(Routine.id == routine_id, Routine.user_id == user_id)
    db_routine = session.exec(stmt).first()
    if not db_routine:
        raise HTTPException(status_code=404, detail="Routine not found")
    if db_routine.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="このルーティンを消去する権限がありません。")
    
    session.delete(db_routine)
    try:
        session.commit()
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail="Failed to delete routine")
    return None