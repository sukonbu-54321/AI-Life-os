// frontend/components/CoreHUD.tsx
'use client';

import { useMemo } from 'react';

type CoreHUDProps = {
  mission: string;
  progress: number;
  remainingDays: number;
  notToDoList: string[];
  timeColorClass: string;
  targetDate?: string;
};

export default function CoreHUD({ mission, progress, remainingDays, notToDoList, timeColorClass, targetDate }: CoreHUDProps) {
  // 対象期日（指定期日または2028-04-01）とのミリ秒差分から正確な残日数を算出
  const calculatedRemainingDays = useMemo(() => {
    const target = targetDate ? new Date(targetDate) : new Date("2028-04-01T00:00:00");
    const today = new Date();
    const diffTime = target.getTime() - today.getTime();
    return Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  }, [targetDate]);

  const daysLeft = remainingDays > 0 ? remainingDays : calculatedRemainingDays;
  const isMissionEmpty = !mission || mission === "目標を入力してください" || mission === "未設定";

  return (
    <div className={`w-full max-w-2xl p-4 sm:p-5 rounded-2xl border-2 shadow-2xl transition-all duration-1000 ${timeColorClass} border-opacity-50`}>
      
      {/* 1. 目標進捗パネル (整然とした2行アライメント) */}
      <div className="mb-4 bg-black/30 p-3 sm:p-4 rounded-xl border border-white/10 space-y-2.5">
        <div className="flex justify-between items-baseline">
          <span className="text-xs opacity-75 font-medium">
            目標達成日: {targetDate ? new Date(targetDate).toLocaleDateString('sv-SE').replace(/-/g, '.') : '2028.04'}
          </span>
          <span className="text-lg sm:text-xl font-black text-blue-400 tracking-wider">
            残り {daysLeft} 日
          </span>
        </div>

        <div className="flex justify-between items-baseline">
          <span className="text-xs opacity-75 font-medium">現在の進捗</span>
          <span className="text-base sm:text-lg font-black text-emerald-400 tracking-wider">
            {progress.toFixed(2)}%
          </span>
        </div>

        <div className="w-full bg-black/50 rounded-full h-3 overflow-hidden border border-gray-700/60 shadow-inner">
          <div 
            className="bg-gradient-to-r from-emerald-500 to-green-400 h-full transition-all duration-1000" 
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* 2. 今日一番重要なタスク */}
      <div className="mb-4 border border-blue-500/40 bg-black/25 rounded-xl p-3.5 border-l-4 border-l-blue-500">
        <h3 className="text-blue-400 text-xs font-bold mb-2 flex items-center tracking-wider">
          <span className="mr-2">💎</span> 今日いちばん重要なタスク
        </h3>
        {isMissionEmpty ? (
          <div className="border border-dashed border-cyan-500/50 bg-cyan-950/20 p-2.5 rounded-lg text-cyan-300 text-xs sm:text-sm font-medium flex items-center justify-between gap-3 hover:border-cyan-400 hover:bg-cyan-950/40 transition-all cursor-pointer group">
            <span className="truncate">🎯 目標タブで設定</span>
            <span className="text-[11px] font-mono shrink-0 px-2 py-0.5 rounded bg-cyan-950/70 border border-cyan-500/40 text-cyan-300 flex items-center gap-1 group-hover:border-cyan-300">
              <span>✏️</span>
              <span>未設定</span>
            </span>
          </div>
        ) : (
          <p className="text-white text-base sm:text-lg font-bold leading-snug">
            {mission}
          </p>
        )}
      </div>

      {/* 3. やらないことリスト */}
      <div className="border border-red-500/40 bg-black/25 rounded-xl p-3.5 border-l-4 border-l-red-500">
        <h3 className="text-red-400 text-xs font-bold mb-2.5 flex items-center tracking-wider">
          <span className="mr-2">🚫</span> やらないことリスト
        </h3>
        <ul className="space-y-1.5">
          {notToDoList.map((item, index) => (
            <li key={index} className="flex items-center text-xs opacity-85 font-medium">
              <span className="text-red-500 mr-2 text-sm font-bold">×</span> {item}
            </li>
          ))}
        </ul>
      </div>

    </div>
  );
}