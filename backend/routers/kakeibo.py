from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select, func
from database import get_session
from models import (
    KakeiboTransaction, KakeiboTransactionCreate, KakeiboFixedCost, KakeiboFixedCostCreate, 
    KakeiboBudget, KakeiboBudgetCreate, FiveAssetsLog, FiveAssetsLogCreate
)
from datetime import datetime, date, time
import calendar
from dependencies import get_current_user_id

router = APIRouter(prefix="/kakeibo", tags=["Kakeibo"])

@router.get("/summary")
async def get_kakeibo_summary(
    base_defense_balance: int = 0,
    session: Session = Depends(get_session),
    user_id: int = Depends(get_current_user_id),
):
    try:
        now = datetime.now()
        current_month_str = now.strftime("%Y-%m")

        budget_stmt = select(KakeiboBudget).where(
            KakeiboBudget.month == current_month_str,
            KakeiboBudget.user_id == user_id,
        )
        budget_record = session.exec(budget_stmt).first()
        monthly_budget = budget_record.amount if budget_record else 0

        start_of_month = datetime(now.year, now.month, 1)
        if now.month == 12:
            end_of_month = datetime(now.year + 1, 1, 1)
        else:
            end_of_month = datetime(now.year, now.month + 1, 1)

        fixed_costs_stmt = select(KakeiboFixedCost).where(
            KakeiboFixedCost.is_active == True,
            KakeiboFixedCost.user_id == user_id,
        )
        active_fixed_costs = session.exec(fixed_costs_stmt).all()

        # N+1クエリ解消: 当月の取引を一括取得し、ハッシュマップで O(N + M) 照合
        month_txs = session.exec(
            select(KakeiboTransaction).where(
                KakeiboTransaction.user_id == user_id,
                KakeiboTransaction.recorded_at >= start_of_month,
                KakeiboTransaction.recorded_at < end_of_month,
            )
        ).all()
        # 自動計上分だけを固定費設定と突き合わせる。手入力の取引はメモが同じでも削除しない。
        # 自動計上は recorded_at が必ず 0時ちょうど、手入力は現在時刻になるため、これで判別する。
        auto_txs: dict[str, list[KakeiboTransaction]] = {}
        manual_fixed_txs: dict[str, list[KakeiboTransaction]] = {}
        for tx in month_txs:
            if tx.note is None or not tx.is_fixed_cost:
                continue
            group = auto_txs if tx.recorded_at.time() == time.min else manual_fixed_txs
            group.setdefault(tx.note, []).append(tx)

        for fc in active_fixed_costs:
            # 同額の固定費が計上済み（手入力を優先）なら、二重に計上しない
            matched = False
            for group in (manual_fixed_txs, auto_txs):
                candidates = group.get(fc.note, [])
                hit = next((tx for tx in candidates if tx.amount == fc.amount), None)
                if hit:
                    candidates.remove(hit)
                    matched = True
                    break
            if matched:
                continue

            recorded_date = datetime(now.year, now.month, min(fc.day_of_month, calendar.monthrange(now.year, now.month)[1]))
            session.add(KakeiboTransaction(
                user_id=user_id,
                amount=fc.amount,
                category=fc.category,
                note=fc.note,
                is_fixed_cost=True,
                recorded_at=recorded_date,
            ))

        # 同時アクセスで重複した分や旧金額の自動計上だけを片付ける
        for note in {fc.note for fc in active_fixed_costs}:
            for tx in auto_txs.get(note, []):
                session.delete(tx)

        tx_stmt = select(func.sum(KakeiboTransaction.amount)).where(
            KakeiboTransaction.user_id == user_id,
            KakeiboTransaction.recorded_at >= start_of_month,
            KakeiboTransaction.recorded_at < end_of_month,
        )
        total_spent = session.exec(tx_stmt).one() or 0
        remaining_budget = monthly_budget - total_spent

        days_in_month = calendar.monthrange(now.year, now.month)[1]
        elapsed_days = now.day
        elapsed_ratio = elapsed_days / days_in_month
        spent_ratio = total_spent / monthly_budget if monthly_budget > 0 else 0
        if monthly_budget == 0 and total_spent == 0:
            status_msg = "未設定"
        else:
            status_msg = "順調！" if spent_ratio <= elapsed_ratio else "要警戒！"

        sum_income = session.exec(
            select(func.sum(FiveAssetsLog.side_income)).where(FiveAssetsLog.user_id == user_id)
        ).one() or 0
        sum_noise = session.exec(
            select(func.sum(FiveAssetsLog.noise_expense)).where(FiveAssetsLog.user_id == user_id)
        ).one() or 0
        free_defense_balance = base_defense_balance + sum_income - sum_noise

        # 改ざん防止のための生存期間 (Survival Runway) のバックエンド計算移行 (最低コスト: 10,000円)
        monthly_cost = total_spent if total_spent >= 10000 else 10000
        survival_runway = round(free_defense_balance / monthly_cost, 1) if free_defense_balance > 0 else 0.0

        session.commit()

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
        session.rollback()
        print(f"Kakeibo Summary Error: {e}")
        raise HTTPException(status_code=500, detail="家計簿サマリーの取得に失敗しました。")

@router.post("/transaction", status_code=status.HTTP_201_CREATED)
async def create_transaction(data: KakeiboTransactionCreate, session: Session = Depends(get_session),user_id: int = Depends(get_current_user_id)):
    try:
        db_tx = KakeiboTransaction.model_validate(data)
        db_tx.user_id = user_id
        session.add(db_tx)
        session.flush()

        # 連結ロジック: 取引が作成されたら当日の five_assets_logs に自動集計
        today = date.today()
        stmt = select(FiveAssetsLog).where(FiveAssetsLog.user_id == user_id, FiveAssetsLog.date == today)
        db_finance = session.exec(stmt).first()

        # 分類判定
        noise_add = 0
        invest_add = 0
        income_add = 0
        
        if data.category == "自己投資":
            invest_add = data.amount
        elif data.category in ["食費", "交際費", "その他"] and not data.is_fixed_cost:
            # 自己投資や固定費以外の変動費をノイズ支出（無駄遣い）としてテスト的に集計
            noise_add = data.amount
        
        if db_finance:
            db_finance.noise_expense += noise_add
            db_finance.investment_amount += invest_add
            db_finance.side_income += income_add
            session.add(db_finance)
        else:
            db_finance = FiveAssetsLog(
                user_id=user_id,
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
async def create_fixed_cost(data: KakeiboFixedCostCreate, session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    try:
        db_fc = KakeiboFixedCost.model_validate(data)
        db_fc.user_id = user_id
        session.add(db_fc)
        session.commit()
        session.refresh(db_fc)
        return {"success": True, "data": db_fc}
    except Exception as e:
        session.rollback()
        print(f"Fixed_cost Create Error: {e}")
        raise HTTPException(status_code=500, detail="固定費設定の登録に失敗しました。")

@router.post("/budget", status_code=status.HTTP_201_CREATED)
async def create_budget(data: KakeiboBudgetCreate, session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    try:
        budget_stmt = select(KakeiboBudget).where(
            KakeiboBudget.month == data.month,
            KakeiboBudget.user_id == user_id,
        )
        db_budget = session.exec(budget_stmt).first()
        if db_budget:
            db_budget.amount = data.amount
        else:
            db_budget = KakeiboBudget.model_validate(data)
            db_budget.user_id = user_id

        session.add(db_budget)
        session.commit()
        session.refresh(db_budget)
        return {"success": True, "data": db_budget}
    except Exception as e:
        session.rollback()
        print(f"Budget Create Error: {e}")
        raise HTTPException(status_code=500, detail="予算設定の保存に失敗しました。")

# 新規追加: 1日1行家計簿のUpsertエンドポイント（防衛費、ノイズ支出等のクイック登録用）
@router.post("/finance", status_code=status.HTTP_201_CREATED)
async def upsert_finance(data: FiveAssetsLogCreate, session: Session = Depends(get_session),user_id: int = Depends(get_current_user_id)):
    try:
        stmt = select(FiveAssetsLog).where(
            FiveAssetsLog.date == data.date,
            FiveAssetsLog.user_id == user_id,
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
            db_finance.user_id = user_id 
            session.add(db_finance)

        session.commit()
        session.refresh(db_finance)
        return {"success": True, "data": db_finance}
    except Exception as e:
        session.rollback()
        print(f"Finance Upsert Error: {e}")
        raise HTTPException(status_code=500, detail="家計簿ログの保存に失敗しました。")

@router.get("/transactions")
async def get_transactions(limit: int = 100, session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    try:
        stmt = (
            select(KakeiboTransaction)
            .where(KakeiboTransaction.user_id == user_id)
            .order_by(KakeiboTransaction.recorded_at.desc())
            .limit(limit)
        )
        txs = session.exec(stmt).all()
        return {
            "success": True,
            "data": [
                {
                    "id": tx.id,
                    "user_id": tx.user_id,
                    "amount": tx.amount,
                    "category": tx.category,
                    "note": tx.note,
                    "is_fixed_cost": tx.is_fixed_cost,
                    "isFixedCost": tx.is_fixed_cost,
                    "recorded_at": tx.recorded_at.isoformat() if tx.recorded_at else None,
                }
                for tx in txs
            ],
        }
    except Exception as e:
        print(f"Get Transactions Error: {e}")
        raise HTTPException(status_code=500, detail="取引履歴の取得に失敗しました。")

@router.get("/fixed-costs")
async def get_fixed_costs(session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    try:
        stmt = select(KakeiboFixedCost).where(
            KakeiboFixedCost.is_active == True,
            KakeiboFixedCost.user_id == user_id,
        )
        fixed_costs = session.exec(stmt).all()
        return {"success": True, "data": fixed_costs}
    except Exception as e:
        print(f"Get Fixed Costs Error: {e}")
        raise HTTPException(status_code=500, detail="固定費設定の取得に失敗しました。")

@router.get("/finance/history")
async def get_finance_history(limit: int = 50, session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    try:
        stmt = (
            select(FiveAssetsLog)
            .where(FiveAssetsLog.user_id == user_id)
            .order_by(FiveAssetsLog.date.desc())
            .limit(limit)
        )
        history = session.exec(stmt).all()
        return {"success": True, "data": history}
    except Exception as e:
        print(f"Get Finance History Error: {e}")
        raise HTTPException(status_code=500, detail="資産ログ履歴の取得に失敗しました。")

@router.delete("/transaction/{id}")
async def delete_transaction(id: int, session: Session = Depends(get_session),user_id: int = Depends(get_current_user_id)):
    try:
        tx = session.get(KakeiboTransaction, id)
        if not tx:
            raise HTTPException(status_code=404, detail="取引が見つかりません。")
        if tx.user_id != user_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="この取引を削除する権限がありません。")
        # 資産ログの調整
        today = date.today()
        stmt = select(FiveAssetsLog).where(FiveAssetsLog.user_id == user_id, FiveAssetsLog.date == today)
        db_finance = session.exec(stmt).first()
        if db_finance:
            if tx.category == "自己投資":
                db_finance.investment_amount = max(0, db_finance.investment_amount - tx.amount)
            elif tx.category in ["食費", "交際費", "その他"] and not tx.is_fixed_cost:
                db_finance.noise_expense = max(0, db_finance.noise_expense - tx.amount)
            session.add(db_finance)

        session.delete(tx)
        session.commit()
        return {"success": True, "message": "取引を削除しました。"}
    except HTTPException as he:
        raise he
    except Exception as e:
        session.rollback()
        print(f"Transaction Delete Error: {e}")
        raise HTTPException(status_code=500, detail="取引の削除に失敗しました。")

@router.delete("/fixed-cost/{id}")
async def delete_fixed_cost(id: int, session: Session = Depends(get_session), user_id: int = Depends(get_current_user_id)):
    try:
        fc = session.get(KakeiboFixedCost, id)
        if not fc:
            raise HTTPException(status_code=404, detail="固定費設定が見つかりません。")
        if fc.user_id != user_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="この固定費設定を削除する権限がありません。")
        
        # 当月の自動記録取引も削除
        now = datetime.now()
        start_of_month = datetime(now.year, now.month, 1)
        if now.month == 12:
            end_of_month = datetime(now.year + 1, 1, 1)
        else:
            end_of_month = datetime(now.year, now.month + 1, 1)
            
        existing_txs = session.exec(select(KakeiboTransaction).where(
            KakeiboTransaction.user_id == user_id,
            KakeiboTransaction.note == fc.note,
            KakeiboTransaction.is_fixed_cost == True,
            KakeiboTransaction.recorded_at >= start_of_month,
            KakeiboTransaction.recorded_at < end_of_month
        )).all()
        for tx in existing_txs:
            session.delete(tx)

        session.delete(fc)
        session.commit()
        return {"success": True, "message": "固定費設定を削除しました。"}
    except HTTPException as he:
        raise he
    except Exception as e:
        session.rollback()
        print(f"Fixed Cost Delete Error: {e}")
        raise HTTPException(status_code=500, detail="固定費設定の削除に失敗しました。")
