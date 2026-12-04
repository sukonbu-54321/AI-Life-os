// frontend/components/CoreHUD.tsx
'use client';

import { useMemo } from 'react';

type CoreHUDProps = {
  mission: string;
  progress: number;
  remainingDays: number | null;
  notToDoList: string[];
  timeColorClass: string;
  targetDate?: string;
};

export default function CoreHUD({ mission, progress, remainingDays, notToDoList, timeColorClass, targetDate }: CoreHUDProps) {
  // 指定期日とのミリ秒差分から正確な残日数を算出（未設定時は null）
  const calculatedRemainingDays = useMemo(() => {
    if (!targetDate) return null;
    const target = new Date(targetDate);
    if (isNaN(target.getTime())) return null;
    const today = new Date();
    const diffTime = target.getTime() - today.getTime();
    return Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  }, [targetDate]);

  const hasTargetDate = Boolean(targetDate && !isNaN(new Date(targetDate).getTime()));

  const daysLeft = !hasTargetDate
    ? null
    : remainingDays !== null && remainingDays !== undefined
    ? remainingDays
    : calculatedRemainingDays;

  const isMissionEmpty = !mission || mission === "目標を入力してください" || mission === "未設定";

  return (
    <div className={`w-full max-w-2xl p-4 sm:p-5 transition-all duration-500 ${timeColorClass}`}>

      {/* 1. 目標進捗パネル (整然とした2行アライメント / 通常・完了＝シアン・エメラルド) */}
      <div className="mb-3.5 bg-[var(--hud-input)] p-3 sm:p-4 hud-chamfer-sm border border-white/10 border-t-white/15 space-y-2.5">
        <div className="flex justify-between items-baseline">
          <span className="text-xs text-[#9ca3af] font-medium">
            目標達成日: {targetDate ? new Date(targetDate).toLocaleDateString('sv-SE').replace(/-/g, '.') : '未設定'}
          </span>
          <span className="text-lg sm:text-xl font-black text-cyan-400 tracking-wider">
            {daysLeft !== null ? `残り ${daysLeft} 日` : '残り -- 日'}
          </span>
        </div>

        <div className="flex justify-between items-baseline">
          <span className="text-xs text-[#9ca3af] font-medium">現在の進捗</span>
          <span className="text-base sm:text-lg font-black text-emerald-400 tracking-wider">
            {progress.toFixed(2)}%
          </span>
        </div>

        <div className="w-full bg-black/50 rounded-full h-2.5 overflow-hidden border border-white/10 shadow-inner">
          <div
            className="bg-gradient-to-r from-cyan-400 to-emerald-400 h-full transition-all duration-1000 shadow-[0_0_10px_rgba(16,185,129,0.5)]"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      </div>

      {/* 2. 今日一番重要なタスク (重要・アクティブ＝ネオンアンバー/シアン) */}
      <div className="mb-3.5 border border-cyan-500/35 border-t-white/15 bg-[var(--hud-input)] hud-chamfer-sm p-3.5 border-l-4 border-l-cyan-400">
        <h3 className="text-cyan-400 text-xs font-bold mb-2 flex items-center tracking-wider">
          <span className="mr-2">💎</span> 今日いちばん重要なタスク
        </h3>
        {isMissionEmpty ? (
          <div className="border border-dashed border-cyan-500/45 bg-cyan-950/20 p-2.5 hud-chamfer-sm text-cyan-300 text-xs sm:text-sm font-medium flex items-center justify-between gap-3 hover:border-cyan-400 hover:bg-cyan-950/35 transition-all cursor-pointer group">
            <span className="truncate">🎯 目標タブで設定</span>
            <span className="text-[11px] font-mono shrink-0 px-2 py-0.5 hud-chamfer-sm bg-cyan-950/70 border border-cyan-500/40 text-amber-300 flex items-center gap-1 group-hover:border-cyan-300">
              <span>✏️</span>
              <span>未設定</span>
            </span>
          </div>
        ) : (
          <p className="text-[#f1f5f9] text-base sm:text-lg font-bold leading-snug">
            {mission}
          </p>
        )}
      </div>

      {/* 3. やらないことリスト (警戒＝クリムゾン) */}
      <div className="border border-red-500/35 border-t-red-400/50 bg-[var(--hud-input)] hud-chamfer-sm p-3.5 border-l-4 border-l-red-500">
        <h3 className="text-red-400 text-xs font-bold mb-2 flex items-center tracking-wider">
          <span className="mr-2">🚫</span> やらないことリスト
        </h3>
        {notToDoList.length === 0 ? (
          <p className="text-xs text-[#9ca3af] font-mono">未設定</p>
        ) : (
          <ul className="space-y-1.5">
            {notToDoList.map((item, index) => (
              <li key={index} className="flex items-center text-xs text-[#cbd5e1] font-medium">
                <span className="text-red-400 mr-2 text-sm font-bold">×</span> {item}
              </li>
            ))}
          </ul>
        )}
      </div>

    </div>
  );
}
