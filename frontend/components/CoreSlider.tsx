'use client';
import { useState, useEffect } from 'react';
import { SummaryData } from '../services/summary_get';

// 2. Props の型を any から SummaryData へ変更
type CoreSliderProps = {
  summaryData: SummaryData | null; 
};

export default function CoreSlider({ summaryData }: CoreSliderProps) {
  const [currentIndex, setCurrentIndex] = useState(0);

  // 【完全性(Integrity)】バックエンドで一意に計算された理論値と進捗率を使用し、正確な差分を表示。
  const theoretical = summaryData?.theoretical_progress ?? 0; 
  const actual = summaryData?.progress ?? 0;
  const delta = summaryData?.delta ?? 0;

  // 【可用性(Availability)】情報の高密度表示と自動スライド機能。ユーザーの視覚的負担を抑えつつ多角的にステータスを伝達。
  const slides = [
    {
      title: "CHRONOS: TIME STATUS",
      content: (
        <div className="space-y-1">
          <p className="text-2xl font-black text-blue-400">あと {summaryData?.remaining_days ?? '---'} 日</p>
          <p className="text-xs opacity-70">
            {summaryData?.latest_vision?.target_date 
              ? `${new Date(summaryData.latest_vision.target_date).toLocaleDateString('sv-SE').replace(/-/g, '.')} 目標達成まで一秒の停滞も許さない。` 
              : "2028.04 基礎構築完了まで一秒の停滞も許さない。"}
          </p>
        </div>
      ),
      color: "border-blue-500 bg-blue-950/20"
    },
    {
      title: "VS FUTURE ME (PROGRESS DELTA)",
      content: (
        <div className="space-y-2">
          <div className="flex justify-between items-end">
            <div className="text-xs">
              <p className="opacity-60 text-[10px]">THEORETICAL</p>
              <p className="font-mono text-blue-300">{theoretical.toFixed(2)}%</p>
            </div>
            <div className="text-right">
              <p className="opacity-60 text-[10px]">ACTUAL</p>
              <p className={`text-lg font-black ${delta >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {actual.toFixed(2)}%
              </p>
            </div>
          </div>
          {/* 差分ゲージ */}
          <div className="text-center py-1 bg-black/40 rounded border border-white/10">
            <span className={`text-xs font-bold ${delta >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              DIFF: {delta >= 0 ? '▲' : '▼'} {Math.abs(delta).toFixed(4)}%
            </span>
          </div>
        </div>
      ),
      color: "border-purple-500 bg-purple-950/20"
    },
    {
      title: "KAKEIBO: BUDGET TRACKER",
      content: (
        <div className="space-y-1">
          <p className="text-xl font-black text-amber-400">
            残り予算: {summaryData?.kakeibo_summary?.remaining_budget?.toLocaleString() ?? '---'} 円
          </p>
          <p className="text-xs opacity-70">
            当月支出: {summaryData?.kakeibo_summary?.total_spent?.toLocaleString() ?? '---'} / {summaryData?.kakeibo_summary?.monthly_budget?.toLocaleString() ?? '---'} 円
          </p>
          <div className="inline-block text-[10px] font-bold px-2 py-0.5 mt-1 rounded bg-black/40 border border-white/10">
            ペース: <span className={summaryData?.kakeibo_summary?.status === "順調！" ? "text-green-400" : "text-red-400"}>
              {summaryData?.kakeibo_summary?.status ?? '---'}
            </span>
          </div>
        </div>
      ),
      color: "border-amber-500 bg-amber-950/20"
    },
    {
      title: "LATEST ANALYTICS: HEALTH",
      content: (
        <div className="space-y-1 text-xs">
          <p className="text-sm font-black flex justify-between">
            <span>Status: {summaryData?.latest_health?.excellent ? 'EXCELLENT 🚀' : 
            summaryData?.latest_health?.good ? 'STABLE ✅' : 'RECOVERY NEEDED 🛠️'}</span>
            {(summaryData?.latest_health?.sleep_hours !== undefined && summaryData?.latest_health?.sleep_hours !== null) ? (
              <span className="text-emerald-400 font-mono">睡眠: {summaryData.latest_health.sleep_hours}時間</span>
            ) : summaryData?.latest_health?.sleep_score ? (
              <span className="text-emerald-400 font-mono">睡眠: {summaryData.latest_health.sleep_score}点</span>
            ) : null}
          </p>
          {summaryData?.latest_health?.sleep_note && (
            <p className="opacity-70 italic text-[10px]">({summaryData.latest_health.sleep_note})</p>
          )}
          {summaryData?.latest_health?.morning_activity && (
            <p className="text-[10px] text-cyan-400 mt-1">☀️ 朝活: {summaryData.latest_health.morning_activity}</p>
          )}
          {summaryData?.latest_health?.note && (
            <p className="opacity-75">{summaryData.latest_health.note}</p>
          )}
        </div>
      ),
      color: "border-emerald-500 bg-emerald-950/20"
    },
    {
      title: "FUTURE SEED: DAILY INSIGHT",
      content: (
        <div className="space-y-1">
          <p className="text-sm font-bold text-emerald-400">気づき: {summaryData?.latest_insight?.content || '探索中...'}</p>
          <p className="text-[10px] opacity-70">Next Action: {summaryData?.latest_insight?.action_change}</p>
        </div>
      ),
      color: "border-emerald-500 bg-emerald-950/20"
    }

  ];

  // 自動スライド
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, 8000); // 8秒ごとに切り替え
    return () => clearInterval(timer);
  }, [slides.length]);

  return (
    <div className="w-full max-w-md group relative">
      {/* 背景の装飾的なグリッドライン（HUD感演出） */}
      <div className="absolute inset-0 grid grid-cols-4 gap-1 opacity-10 pointer-events-none">
        {[...Array(4)].map((_, i) => <div key={i} className="border-l border-white h-full" />)}
      </div>

      <div className={`p-5 rounded-xl border-t-2 border-b-2 shadow-2xl transition-all duration-700 min-h-[140px] flex flex-col justify-between ${slides[currentIndex].color}`}>
        <div>
          <h3 className="text-[10px] font-black tracking-[0.3em] uppercase opacity-50 mb-3 flex justify-between">
            <span>{slides[currentIndex].title}</span>
            <span>0{currentIndex + 1} / 0{slides.length}</span>
          </h3>
          <div className="animate-in fade-in slide-in-from-right-4 duration-500">
            {slides[currentIndex].content}
          </div>
        </div>

        {/* 下部のインジケーター */}
        <div className="flex gap-1.5 mt-4 justify-center">
          {slides.map((_, i) => (
            <div 
              key={i} 
              className={`h-1 transition-all duration-300 rounded-full ${i === currentIndex ? 'w-6 bg-white' : 'w-1.5 bg-white/20'}`}
            />
          ))}
        </div>
      </div>

      {/* 手動切り替えボタン（マウスホバー時のみ表示） */}
      <button 
        onClick={() => setCurrentIndex((prev) => (prev + 1) % slides.length)}
        className="absolute -right-12 top-1/2 -translate-y-1/2 p-2 opacity-0 group-hover:opacity-100 transition-opacity text-white/30 hover:text-white"
      >
        NEXT ❯
      </button>
    </div>
  );
}