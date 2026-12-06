'use client';

import { useState } from 'react';
import { pendingSyncService } from '../services/pending_sync_service';

interface KakeiboInputProps {
  freeDefenseBalance?: number;
  kakeiboStatus?: string;
  onResult?: () => void;
}

export default function KakeiboInput({
  freeDefenseBalance = 0,
  kakeiboStatus = "未設定",
  onResult
}: KakeiboInputProps) {
  const [activeTab, setActiveTab] = useState<'five_assets' | 'transaction'>('five_assets');

  // Daily Five Assets Log States
  const [noiseExpense, setNoiseExpense] = useState<number>(0);
  const [investmentAmount, setInvestmentAmount] = useState<number>(0);
  const [sideIncome, setSideIncome] = useState<number>(0);
  const [powerMemo, setPowerMemo] = useState<string>('');

  // Transaction States
  const [amount, setAmount] = useState<string>('');
  const [category, setCategory] = useState<string>('食費');
  const [note, setNote] = useState<string>('');
  const [isFixedCost, setIsFixedCost] = useState<boolean>(false);

  // Quick addition for Noise Expense
  const addNoise = (value: number) => {
    setNoiseExpense(prev => prev + value);
  };

  const handleSaveFinance = async () => {
    const payload = {
      date: new Date().toISOString().split('T')[0],
      noise_expense: noiseExpense,
      investment_amount: investmentAmount,
      side_income: sideIncome,
      power_memo: powerMemo.trim() || null
    };

    await pendingSyncService.addPendingLog('finance', payload);
    alert("お金の5つの力ログを一時保存しました。\n同期時にDBに保存されます。");
    
    if (onResult) onResult();
  };

  const handleSaveTransaction = async () => {
    const numAmount = Number(amount);
    if (!amount || isNaN(numAmount) || numAmount <= 0) {
      alert('正しい金額を入力してください！');
      return;
    }

    const payload = {
      amount: numAmount,
      category: category,
      note: note.trim() || null,
      isFixedCost: isFixedCost
    };

    await pendingSyncService.addPendingLog('kakeibo', payload);
    alert('支出トランザクションを一時保存しました（PostgreSQL保存時に当日の5つの力ログとも自動連携されます）。');
    
    setAmount('');
    setNote('');
    setIsFixedCost(false);
    if (onResult) onResult();
  };

  return (
    <div className="p-4 sm:p-5 border border-[var(--hud-border)] border-t-[var(--hud-border-top)] bg-[var(--hud-input)]/70 hud-chamfer-sm shadow-inner w-full h-full min-h-[340px] flex flex-col justify-between text-[#f1f5f9]">
      <div className="shrink-0">
        <h2 className="text-sm sm:text-base font-black text-amber-400 tracking-tighter flex items-center justify-between mb-2">
          <span>💰 ASSETS & KAKEIBO LOG</span>
          {/* タブの切り替え */}
          <div className="flex gap-1 text-[9px] bg-[var(--hud-input)] p-0.5 hud-chamfer-sm border border-white/10">
            <button
              onClick={() => setActiveTab('five_assets')}
              className={`px-2 py-0.5 hud-chamfer-sm font-bold transition-all cursor-pointer ${activeTab === 'five_assets' ? 'bg-amber-500 text-[#0d0f14]' : 'text-[#9ca3af]'}`}
            >
              5つの力
            </button>
            <button
              onClick={() => setActiveTab('transaction')}
              className={`px-2 py-0.5 hud-chamfer-sm font-bold transition-all cursor-pointer ${activeTab === 'transaction' ? 'bg-amber-500 text-[#0d0f14]' : 'text-[#9ca3af]'}`}
            >
              明細記録
            </button>
          </div>
        </h2>
      </div>

      {activeTab === 'five_assets' ? (
        // --- 5つの力メーター・日次サマリー入力タブ ---
        <div className="flex-1 flex flex-col justify-between overflow-y-auto space-y-3 pr-1 scrollbar-thin text-xs">
          {/* ステータス & メーター表示 */}
          <div className="grid grid-cols-2 gap-3 bg-[var(--hud-panel)] border border-amber-500/25 border-t-white/15 p-3 hud-chamfer-sm">
            <div>
              <span className="text-[9px] font-bold text-[#9ca3af] block">自由防衛費残高</span>
              <span className="text-sm font-black text-amber-300">
                {freeDefenseBalance.toLocaleString()} 円
              </span>
            </div>
            <div>
              <span className="text-[9px] font-bold text-[#9ca3af] block">FIRE達成予定ペース</span>
              <span className={`text-[10px] font-black px-1.5 py-0.5 hud-chamfer-sm ${kakeiboStatus === "順順調！" || kakeiboStatus === "順調！" ? 'bg-emerald-500 text-[#0d0f14]' : 'bg-red-500 text-[#f1f5f9]'}`}>
                🚀 {kakeiboStatus === "順調！" ? "爆速安定" : "要警戒"}
              </span>
            </div>
          </div>

          {/* クイック加算ノイズ支出 */}
          <div>
            <label className="text-[10px] font-bold text-[#9ca3af] block mb-1">
              ノイズ支出累計 (無駄遣い): <span className="text-amber-400 font-bold">{noiseExpense} 円</span>
            </label>
            <div className="flex gap-2">
              <button
                onClick={() => addNoise(500)}
                className="flex-1 bg-[var(--hud-input)] border border-amber-500/40 text-amber-300 text-xs font-bold py-2 min-h-[38px] hud-chamfer-sm hover:bg-amber-500/20 transition-all active:scale-95 cursor-pointer"
              >
                +500円
              </button>
              <button
                onClick={() => addNoise(1000)}
                className="flex-1 bg-[var(--hud-input)] border border-amber-500/40 text-amber-300 text-xs font-bold py-2 min-h-[38px] hud-chamfer-sm hover:bg-amber-500/20 transition-all active:scale-95 cursor-pointer"
              >
                +1000円
              </button>
              <button
                onClick={() => setNoiseExpense(0)}
                className="bg-[var(--hud-input)] border border-white/15 text-[10px] px-3 py-2 min-h-[38px] hud-chamfer-sm hover:bg-white/5 text-[#cbd5e1] cursor-pointer"
              >
                クリア
              </button>
            </div>
          </div>

          {/* 投資額・副業収入 */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold text-[#9ca3af] block mb-1">株式・投資信託等 (円)</label>
              <input
                type="number"
                value={investmentAmount || ''}
                onChange={(e) => setInvestmentAmount(Number(e.target.value))}
                placeholder="例: 10000"
                className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm py-2.5 px-3 text-base sm:text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-amber-400 transition-all"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-[#9ca3af] block mb-1">副業等の収入 (円)</label>
              <input
                type="number"
                value={sideIncome || ''}
                onChange={(e) => setSideIncome(Number(e.target.value))}
                placeholder="例: 5000"
                className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm py-2.5 px-3 text-base sm:text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-amber-400 transition-all"
              />
            </div>
          </div>

          {/* 5つの力気づきメモ */}
          <div>
            <label className="text-[10px] font-bold text-[#9ca3af] block mb-1">5つの力に関する気づきメモ</label>
            <input
              type="text"
              value={powerMemo}
              onChange={(e) => setPowerMemo(e.target.value)}
              placeholder="例: 固定費の見直し、積立"
              className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm py-2.5 px-3 text-base sm:text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-amber-400 transition-all"
            />
          </div>

          <button
            onClick={handleSaveFinance}
            className="w-full min-h-[44px] bg-amber-600 hover:bg-amber-500 text-[#f1f5f9] font-black py-2.5 hud-chamfer-sm transition-all shadow-md active:scale-95 text-sm cursor-pointer"
          >
            5つの力ログを一時保存
          </button>
        </div>
      ) : (
        // --- 詳細支出明細記録タブ ---
        <div className="flex-1 flex flex-col justify-between space-y-3 pr-1 text-xs">
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="text-[10px] font-bold text-[#9ca3af] block mb-1">金額 (円)</label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="例: 1200"
                className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm py-2.5 px-3 text-base sm:text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-amber-400 transition-all"
              />
            </div>
            <div className="col-span-1">
              <label className="text-[10px] font-bold text-[#9ca3af] block mb-1">分類</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm py-2.5 px-3 text-base sm:text-sm text-[#f1f5f9] focus:outline-none focus:border-amber-400 transition-all min-h-[44px]"
              >
                <option value="食費" className="bg-[#0f131d] text-[#f1f5f9]">食費</option>
                <option value="交際費" className="bg-[#0f131d] text-[#f1f5f9]">交際費</option>
                <option value="固定費" className="bg-[#0f131d] text-[#f1f5f9]">固定費</option>
                <option value="自己投資" className="bg-[#0f131d] text-[#f1f5f9]">自己投資</option>
                <option value="その他" className="bg-[#0f131d] text-[#f1f5f9]">その他</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold text-[#9ca3af] block mb-1">メモ (店舗名、品目等)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="例: 食費、日用品、交際費"
              className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm py-2.5 px-3 text-base sm:text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-amber-400 transition-all"
            />
          </div>

          <div className="flex items-center">
            <input
              type="checkbox"
              id="fixedCostCheckbox"
              checked={isFixedCost}
              onChange={(e) => setIsFixedCost(e.target.checked)}
              className="w-4 h-4 rounded bg-[var(--hud-input)] border-white/20 text-amber-500 focus:ring-amber-500"
            />
            <label htmlFor="fixedCostCheckbox" className="ml-2 text-[#cbd5e1] font-bold select-none cursor-pointer text-xs">
              固定費として計上する
            </label>
          </div>

          <button
            onClick={handleSaveTransaction}
            className="w-full min-h-[44px] bg-amber-600 hover:bg-amber-500 text-[#f1f5f9] font-black py-2.5 hud-chamfer-sm transition-all cursor-pointer"
          >
            明細トランザクションを一時保存
          </button>
        </div>
      )}
    </div>
  );
}
