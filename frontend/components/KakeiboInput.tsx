'use client';

import { useState } from 'react';
import { kakeiboService } from '../services/kakeibo_service';

export default function KakeiboInput({ onResult }: { onResult?: () => void }) {
  const [amount, setAmount] = useState<string>('');
  const [category, setCategory] = useState<string>('食費');
  const [note, setNote] = useState<string>('');
  const [isFixedCost, setIsFixedCost] = useState<boolean>(false);

  const handleSubmit = async () => {
    const numAmount = Number(amount);
    if (!amount || isNaN(numAmount) || numAmount <= 0) {
      alert('正しい金額を入力してください！');
      return;
    }

    try {
      await kakeiboService.postTransaction({
        amount: numAmount,
        category: category,
        note: note.trim() || null,
        isFixedCost: isFixedCost
      });
      alert('支出を記録しました！');
      setAmount('');
      setNote('');
      setIsFixedCost(false);
      if (onResult) onResult();
    } catch (e) {
      console.error(e);
      alert('支出の記録に失敗しました。');
    }
  };

  return (
    <div className="p-6 border-2 border-amber-500 border-opacity-30 bg-black bg-opacity-20 rounded-2xl shadow-xl w-full max-w-md">
      <h2 className="text-xl font-black mb-4 text-amber-400 tracking-tighter flex items-center">
        <span className="mr-2">💰</span> KAKEIBO LOG
      </h2>
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2">
            <label className="text-[10px] font-bold opacity-50 uppercase tracking-widest block mb-1">Amount (円)</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="例: 1200"
              className="w-full bg-gray-900 border border-gray-700 p-2 rounded text-white text-sm focus:border-amber-500 outline-none"
            />
          </div>
          <div className="col-span-1">
            <label className="text-[10px] font-bold opacity-50 uppercase tracking-widest block mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-gray-900 border border-gray-700 p-2 rounded text-white text-sm focus:border-amber-500 outline-none h-[38px]"
            >
              <option value="食費">食費</option>
              <option value="交際費">交際費</option>
              <option value="固定費">固定費</option>
              <option value="自己投資">自己投資</option>
              <option value="その他">その他</option>
            </select>
          </div>
        </div>

        <div>
          <label className="text-[10px] font-bold opacity-50 uppercase tracking-widest block mb-1">Note (メモ)</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="例: スーパーで買い物"
            className="w-full bg-gray-900 border border-gray-700 p-2 rounded text-white text-sm focus:border-amber-500 outline-none"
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
          <label htmlFor="fixedCostCheckbox" className="ml-2 text-xs text-gray-300 font-bold select-none cursor-pointer">
            固定費としてマークする
          </label>
        </div>

        <button
          onClick={handleSubmit}
          className="w-full bg-amber-600 hover:bg-amber-500 text-white font-black py-3 rounded-lg transition-all transform hover:scale-[1.02] active:scale-[0.98]"
        >
          RECORD TRANSACTION
        </button>
      </div>
    </div>
  );
}
