'use client';

import { useState } from 'react';
import { pendingSyncService } from '../services/pending_sync_service';

interface KakeiboInputProps {
  freeDefenseBalance?: number;
  kakeiboStatus?: string;
  onResult?: () => void;
}

export default function KakeiboInput({ 
  freeDefenseBalance = 54000, 
  kakeiboStatus = "順調！", 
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

  const handleSaveFinance = () => {
    const payload = {
      user_id: "1",
      date: new Date().toISOString().split('T')[0],
      noise_expense: noiseExpense,
      investment_amount: investmentAmount,
      side_income: sideIncome,
      power_memo: powerMemo.trim() || null
    };

    pendingSyncService.addPendingLog('finance', payload);
    alert("お金の5つの力ログを一時保存しました。\n同期時にDBに保存されます。");
    
    if (onResult) onResult();
  };

  const handleSaveTransaction = () => {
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

    pendingSyncService.addPendingLog('kakeibo', payload);
    alert('支出トランザクションを一時保存しました（PostgreSQL保存時に当日の5つの力ログとも自動連携されます）。');
    
    setAmount('');
    setNote('');
    setIsFixedCost(false);
    if (onResult) onResult();
  };

  return (
    <div className="p-4 sm:p-5 border-2 border-amber-500/30 bg-black/25 rounded-2xl shadow-xl w-full h-full min-h-[340px] flex flex-col justify-between">
      <div className="shrink-0">
        <h2 className="text-sm sm:text-base font-black text-amber-400 tracking-tighter flex items-center justify-between mb-2">
          <span>💰 ASSETS & KAKEIBO LOG</span>
          {/* タブの切り替え */}
          <div className="flex gap-1 text-[9px] bg-gray-900 p-0.5 rounded border border-gray-800">
            <button
              onClick={() => setActiveTab('five_assets')}
              className={`px-2 py-0.5 rounded font-bold transition-all ${activeTab === 'five_assets' ? 'bg-amber-500 text-black' : 'text-gray-400'}`}
            >
              5つの力
            </button>
            <button
              onClick={() => setActiveTab('transaction')}
              className={`px-2 py-0.5 rounded font-bold transition-all ${activeTab === 'transaction' ? 'bg-amber-500 text-black' : 'text-gray-400'}`}
            >
              明細記録
            </button>
          </div>
        </h2>
      </div>

      {activeTab === 'five_assets' ? (
        // --- 5つの力メーター・日次サマリー入力タブ ---
        <div className="flex-1 flex flex-col justify-between overflow-y-auto space-y-3 pr-1 scrollbar-thin scrollbar-thumb-gray-800 text-xs">
          {/* ステータス & メーター表示 */}
          <div className="grid grid-cols-2 gap-3 bg-amber-950/20 border border-amber-900/30 p-3 rounded-xl">
            <div>
              <span className="text-[9px] font-bold opacity-50 block">自由防衛費残高</span>
              <span className="text-sm font-black text-amber-300">
                {freeDefenseBalance.toLocaleString()} 円
              </span>
            </div>
            <div>
              <span className="text-[9px] font-bold opacity-50 block">FIRE達成予定ペース</span>
              <span className={`text-[10px] font-black px-1.5 py-0.5 rounded ${kakeiboStatus === "順順調！" || kakeiboStatus === "順調！" ? 'bg-emerald-500 text-black animate-pulse' : 'bg-red-500 text-white'}`}>
                🚀 {kakeiboStatus === "順調！" ? "爆速安定" : "要警戒"}
              </span>
            </div>
          </div>

          {/* クイック加算ノイズ支出 */}
          <div>
            <label className="text-[10px] font-bold opacity-70 block mb-1">
              ノイズ支出累計 (無駄遣い): <span className="text-amber-400 font-bold">{noiseExpense} 円</span>
            </label>
            <div className="flex gap-2">
              <button 
                onClick={() => addNoise(500)}
                className="flex-1 bg-amber-950/50 border border-amber-800 text-xs font-bold py-2 min-h-[38px] rounded-lg hover:bg-amber-900 hover:text-white transition-all active:scale-95"
              >
                +500円
              </button>
              <button 
                onClick={() => addNoise(1000)}
                className="flex-1 bg-amber-950/50 border border-amber-800 text-xs font-bold py-2 min-h-[38px] rounded-lg hover:bg-amber-900 hover:text-white transition-all active:scale-95"
              >
                +1000円
              </button>
              <button 
                onClick={() => setNoiseExpense(0)}
                className="bg-gray-900 border border-gray-800 text-[10px] px-3 py-2 min-h-[38px] rounded-lg hover:bg-gray-800 text-gray-400"
              >
                クリア
              </button>
            </div>
          </div>

          {/* 投資額・副業収入 */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold opacity-70 block mb-1">株式・投資信託等 (円)</label>
              <input
                type="number"
                value={investmentAmount || ''}
                onChange={(e) => setInvestmentAmount(Number(e.target.value))}
                placeholder="例: 10000"
                className="w-full bg-black/45 border border-amber-900/60 rounded-lg py-2.5 px-3 text-base sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold opacity-70 block mb-1">副業等の収入 (円)</label>
              <input
                type="number"
                value={sideIncome || ''}
                onChange={(e) => setSideIncome(Number(e.target.value))}
                placeholder="例: 5000"
                className="w-full bg-black/45 border border-amber-900/60 rounded-lg py-2.5 px-3 text-base sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all"
              />
            </div>
          </div>

          {/* 5つの力気づきメモ */}
          <div>
            <label className="text-[10px] font-bold opacity-70 block mb-1">5つの力に関する気づきメモ</label>
            <input
              type="text"
              value={powerMemo}
              onChange={(e) => setPowerMemo(e.target.value)}
              placeholder="例: 格安SIMへの移行で月3000円セーブ"
              className="w-full bg-black/45 border border-amber-900/60 rounded-lg py-2.5 px-3 text-base sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all"
            />
          </div>

          <button
            onClick={handleSaveFinance}
            className="w-full min-h-[44px] bg-amber-600 hover:bg-amber-500 text-white font-black py-2.5 rounded-xl transition-all shadow-md active:scale-95 text-sm"
          >
            5つの力ログを一時保存
          </button>
        </div>
      ) : (
        // --- 詳細支出明細記録タブ ---
        <div className="flex-1 flex flex-col justify-between space-y-3 pr-1 text-xs">
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="text-[10px] font-bold opacity-70 block mb-1">金額 (円)</label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="例: 1200"
                className="w-full bg-black/45 border border-amber-900/60 rounded-lg py-2.5 px-3 text-base sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all"
              />
            </div>
            <div className="col-span-1">
              <label className="text-[10px] font-bold opacity-70 block mb-1">分類</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-black/45 border border-amber-900/60 rounded-lg py-2.5 px-3 text-base sm:text-sm text-white focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all min-h-[44px]"
              >
                <option value="食費" className="bg-gray-900 text-white">食費</option>
                <option value="交際費" className="bg-gray-900 text-white">交際費</option>
                <option value="固定費" className="bg-gray-900 text-white">固定費</option>
                <option value="自己投資" className="bg-gray-900 text-white">自己投資</option>
                <option value="その他" className="bg-gray-900 text-white">その他</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold opacity-70 block mb-1">メモ (店舗名、品目等)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="例: スーパーで食材購入"
              className="w-full bg-black/45 border border-amber-900/60 rounded-lg py-2.5 px-3 text-base sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all"
            />
          </div>

          <div className="flex items-center">
            <input
              type="checkbox"
              id="fixedCostCheckbox"
              checked={isFixedCost}
              onChange={(e) => setIsFixedCost(e.target.checked)}
              className="w-4 h-4 rounded bg-gray-900 border-gray-700 text-amber-500 focus:ring-amber-500 focus:ring-opacity-25"
            />
            <label htmlFor="fixedCostCheckbox" className="ml-2 text-gray-300 font-bold select-none cursor-pointer text-xs">
              固定費として計上する
            </label>
          </div>

          <button
            onClick={handleSaveTransaction}
            className="w-full bg-amber-600 hover:bg-amber-500 text-white font-black py-2 rounded-xl transition-all"
          >
            明細トランザクションを一時保存
          </button>
        </div>
      )}
    </div>
  );
}
