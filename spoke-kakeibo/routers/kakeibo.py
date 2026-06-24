from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select, func
from database import get_session
from models import (
    KakeiboTransaction, KakeiboTransactionCreate, KakeiboFixedCost, KakeiboFixedCostCreate, 
    KakeiboBudget, KakeiboBudgetCreate, FiveAssetsLog, FiveAssetsLogCreate
)
from datetime import datetime, date
import calendar
from typing import Optional, List

router = APIRouter(prefix="/kakeibo", tags=["Kakeibo"])

@router.get("/summary")
async def get_kakeibo_summary(session: Session = Depends(get_session)):
    try:
        now = datetime.now()
        current_month_str = now.strftime("%Y-%m")
        
        budget_stmt = select(KakeiboBudget).where(KakeiboBudget.month == current_month_str)
        budget_record = session.exec(budget_stmt).first()
        if not budget_record:
            budget_record = KakeiboBudget(amount=100000, month=current_month_str)
            session.add(budget_record)
            session.commit()
            session.refresh(budget_record)
        
        monthly_budget = budget_record.amount
        
        start_of_month = datetime(now.year, now.month, 1)
        if now.month == 12:
            end_of_month = datetime(now.year + 1, 1, 1)
        else:
            end_of_month = datetime(now.year, now.month + 1, 1)
            
        fixed_costs_stmt = select(KakeiboFixedCost).where(KakeiboFixedCost.is_active == True)
        active_fixed_costs = session.exec(fixed_costs_stmt).all()
        
        if not active_fixed_costs:
            default_fixed = [
                KakeiboFixedCost(amount=65000, category="固定費", note="家賃（自動記録）", day_of_month=25),
                KakeiboFixedCost(amount=5000, category="固定費", note="通信費（自動記録）", day_of_month=1)
            ]
            for df in default_fixed:
                session.add(df)
            session.commit()
            active_fixed_costs = default_fixed

        for fc in active_fixed_costs:
            existing_tx_stmt = select(KakeiboTransaction).where(
                KakeiboTransaction.is_fixed_cost == True,
                KakeiboTransaction.note == fc.note,
                KakeiboTransaction.recorded_at >= start_of_month,
                KakeiboTransaction.recorded_at < end_of_month
            )
            existing_tx = session.exec(existing_tx_stmt).first()
            if not existing_tx:
                recorded_date = datetime(now.year, now.month, min(fc.day_of_month, calendar.monthrange(now.year, now.month)[1]))
                new_tx = KakeiboTransaction(
                    amount=fc.amount,
                    category=fc.category,
                    note=fc.note,
                    is_fixed_cost=True,
                    recorded_at=recorded_date
                )
                session.add(new_tx)
        
        session.commit()

        tx_stmt = select(func.sum(KakeiboTransaction.amount)).where(
            KakeiboTransaction.recorded_at >= start_of_month,
            KakeiboTransaction.recorded_at < end_of_month
        )
        total_spent = session.exec(tx_stmt).one() or 0
        remaining_budget = monthly_budget - total_spent
        
        days_in_month = calendar.monthrange(now.year, now.month)[1]
        elapsed_days = now.day
        elapsed_ratio = elapsed_days / days_in_month
        spent_ratio = total_spent / monthly_budget if monthly_budget > 0 else 0
        status_msg = "順調！" if spent_ratio <= elapsed_ratio else "要警戒！"
        
        sum_income = session.exec(select(func.sum(FiveAssetsLog.side_income))).one() or 0
        sum_noise = session.exec(select(func.sum(FiveAssetsLog.noise_expense))).one() or 0
        free_defense_balance = 54000 + sum_income - sum_noise
        
        # 改ざん防止のための生存期間 (Survival Runway) のバックエンド計算移行 (最低コスト: 10,000円)
        monthly_cost = total_spent if total_spent >= 10000 else 10000
        survival_runway = round(free_defense_balance / monthly_cost, 1)
        
        return {
            "success": True,
            "data": {
                "monthly_budget": monthly_budget,
                "total_spent": total_spent,
                "remaining_budget": remaining_budget,
                "status": status_msg,
                "free_defense_balance": free_defense_balance,
                "survival_runway": survival_runway
            }
        }
    except Exception as e:
        print(f"Kakeibo Summary Error: {e}")
        raise HTTPException(status_code=500, detail="家計簿サマリーの取得に失敗しました。")

@router.post("/transaction", status_code=status.HTTP_201_CREATED)
async def create_transaction(data: KakeiboTransactionCreate, session: Session = Depends(get_session)):
    try:
        db_tx = KakeiboTransaction.model_validate(data)
        session.add(db_tx)
        session.commit()
        session.refresh(db_tx)

        today = date.today()
        stmt = select(FiveAssetsLog).where(FiveAssetsLog.user_id == "1", FiveAssetsLog.date == today)
        db_finance = session.exec(stmt).first()

        noise_add = 0
        invest_add = 0
        income_add = 0
        
        if data.category == "自己投資":
            invest_add = data.amount
        elif data.category in ["食費", "交際費", "その他"] and not data.is_fixed_cost:
            noise_add = data.amount
        
        if db_finance:
            db_finance.noise_expense += noise_add
            db_finance.investment_amount += invest_add
            db_finance.side_income += income_add
            session.add(db_finance)
        else:
            db_finance = FiveAssetsLog(
                user_id="1",
                date=today,
                noise_expense=noise_add,
                investment_amount=invest_add,
                side_income=income_add,
                power_memo="自動取引連携ログ"
            )
            session.add(db_finance)
            
        session.commit()
        return {"success": True, "data": db_tx}
    except Exception as e:
        session.rollback()
        print(f"Transaction Create Error: {e}")
        raise HTTPException(status_code=500, detail="支出の記録に失敗しました。")

@router.post("/fixed-cost", status_code=status.HTTP_201_CREATED)
async def create_fixed_cost(data: KakeiboFixedCostCreate, session: Session = Depends(get_session)):
    try:
        db_fc = KakeiboFixedCost.model_validate(data)
        session.add(db_fc)
        session.commit()
        session.refresh(db_fc)
        return {"success": True, "data": db_fc}
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail="固定費設定の登録に失敗しました。")

@router.post("/budget", status_code=status.HTTP_201_CREATED)
async def create_budget(data: KakeiboBudgetCreate, session: Session = Depends(get_session)):
    try:
        budget_stmt = select(KakeiboBudget).where(KakeiboBudget.month == data.month)
        db_budget = session.exec(budget_stmt).first()
        if db_budget:
            db_budget.amount = data.amount
        else:
            db_budget = KakeiboBudget.model_validate(data)
            
        session.add(db_budget)
        session.commit()
        session.refresh(db_budget)
        return {"success": True, "data": db_budget}
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail="予算設定の保存に失敗しました。")

@router.post("/finance", status_code=status.HTTP_201_CREATED)
async def upsert_finance(data: FiveAssetsLogCreate, session: Session = Depends(get_session)):
    try:
        stmt = select(FiveAssetsLog).where(
            FiveAssetsLog.user_id == data.user_id,
            FiveAssetsLog.date == data.date
        )
        db_finance = session.exec(stmt).first()

        if db_finance:
            db_finance.noise_expense = data.noise_expense
            db_finance.investment_amount = data.investment_amount
            db_finance.side_income = data.side_income
            if data.power_memo:
                db_finance.power_memo = data.power_memo
            session.add(db_finance)
        else:
            db_finance = FiveAssetsLog.model_validate(data)
            session.add(db_finance)

        session.commit()
        session.refresh(db_finance)
        return {"success": True, "data": db_finance}
    except Exception as e:
        session.rollback()
        print(f"Finance Upsert Error: {e}")
        raise HTTPException(status_code=500, detail=f"家計簿ログの保存に失敗しました。詳細: {str(e)}")

@router.get("/transactions")
async def get_transactions(limit: int = 100, session: Session = Depends(get_session)):
    try:
        stmt = select(KakeiboTransaction).order_by(KakeiboTransaction.recorded_at.desc()).limit(limit)
        txs = session.exec(stmt).all()
        return {"success": True, "data": txs}
    except Exception as e:
        print(f"Get Transactions Error: {e}")
        raise HTTPException(status_code=500, detail="取引履歴の取得に失敗しました。")

@router.get("/fixed-costs")
async def get_fixed_costs(session: Session = Depends(get_session)):
    try:
        stmt = select(KakeiboFixedCost).where(KakeiboFixedCost.is_active == True)
        fixed_costs = session.exec(stmt).all()
        return {"success": True, "data": fixed_costs}
    except Exception as e:
        print(f"Get Fixed Costs Error: {e}")
        raise HTTPException(status_code=500, detail="固定費設定の取得に失敗しました。")

@router.get("/finance/history")
async def get_finance_history(limit: int = 50, session: Session = Depends(get_session)):
    try:
        stmt = select(FiveAssetsLog).order_by(FiveAssetsLog.date.desc()).limit(limit)
        history = session.exec(stmt).all()
        return {"success": True, "data": history}
    except Exception as e:
        print(f"Get Finance History Error: {e}")
        raise HTTPException(status_code=500, detail="資産ログ履歴の取得に失敗しました。")
