from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select, func
from database import get_session
from models import KakeiboTransaction, KakeiboTransactionCreate, KakeiboFixedCost, KakeiboFixedCostCreate, KakeiboBudget, KakeiboBudgetCreate
from datetime import datetime, date
import calendar

router = APIRouter(prefix="/kakeibo", tags=["Kakeibo"])

@router.get("/summary")
async def get_kakeibo_summary(session: Session = Depends(get_session)):
    try:
        now = datetime.now()
        current_month_str = now.strftime("%Y-%m")
        
        # 1. 予算を取得、なければデフォルト（100,000円）を作成
        budget_stmt = select(KakeiboBudget).where(KakeiboBudget.month == current_month_str)
        budget_record = session.exec(budget_stmt).first()
        if not budget_record:
            budget_record = KakeiboBudget(amount=100000, month=current_month_str)
            session.add(budget_record)
            session.commit()
            session.refresh(budget_record)
        
        monthly_budget = budget_record.amount
        
        # 2. 当月の固定費自動記録判定＆実行
        # 当月既に記録された固定費リストを取得
        start_of_month = datetime(now.year, now.month, 1)
        if now.month == 12:
            end_of_month = datetime(now.year + 1, 1, 1)
        else:
            end_of_month = datetime(now.year, now.month + 1, 1)
            
        fixed_costs_stmt = select(KakeiboFixedCost).where(KakeiboFixedCost.is_active == True)
        active_fixed_costs = session.exec(fixed_costs_stmt).all()
        
        # デフォルトの固定費設定がない場合は、初期設定として作成（家賃65,000円、通信費5,000円など）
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
            # 今月この固定費が既に記録されているかチェック (note と amount で照合)
            existing_tx_stmt = select(KakeiboTransaction).where(
                KakeiboTransaction.is_fixed_cost == True,
                KakeiboTransaction.note == fc.note,
                KakeiboTransaction.recorded_at >= start_of_month,
                KakeiboTransaction.recorded_at < end_of_month
            )
            existing_tx = session.exec(existing_tx_stmt).first()
            if not existing_tx:
                # 記録されていなければ自動記録！
                # 本日時点でその日を過ぎているか、または月次取得した時点で自動計上
                # (仕様書に基づき、当月サマリー取得時に自動的に記録を行う)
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

        # 3. 支出合計の計算
        tx_stmt = select(func.sum(KakeiboTransaction.amount)).where(
            KakeiboTransaction.recorded_at >= start_of_month,
            KakeiboTransaction.recorded_at < end_of_month
        )
        total_spent = session.exec(tx_stmt).one() or 0
        
        # 4. 残り予算とステータスの判定
        remaining_budget = monthly_budget - total_spent
        
        # 経過日数のパーセンテージ
        days_in_month = calendar.monthrange(now.year, now.month)[1]
        elapsed_days = now.day
        elapsed_ratio = elapsed_days / days_in_month
        spent_ratio = total_spent / monthly_budget if monthly_budget > 0 else 0
        
        # 支出のペースが経過日数ペース以下なら「順調」、超えていたら「要警戒」
        status_msg = "順調！" if spent_ratio <= elapsed_ratio else "要警戒！"
        
        return {
            "success": True,
            "data": {
                "monthly_budget": monthly_budget,
                "total_spent": total_spent,
                "remaining_budget": remaining_budget,
                "status": status_msg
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
        return {"success": True, "data": db_tx}
    except Exception as e:
        session.rollback()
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
        # 既存の当月予算がある場合は更新、なければ新規作成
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
