'use client';
import { useState, useEffect } from 'react';
import { SummaryData } from '../services/summary_get';

type CoreSliderProps = {
  summaryData: SummaryData | null; 
};

export default function CoreSlider({ summaryData }: CoreSliderProps) {
  const [currentIndex, setCurrentIndex] = useState(0);

  const theoretical = summaryData?.theoretical_progress ?? 0; 
  const actual = summaryData?.progress ?? 0;
  const delta = summaryData?.delta ?? 0;

  const slides = [
    {
      title: "⏱️ 目標期限と残り日数",
      content: (
        <div className="space-y-1">
          {summaryData?.remaining_days !== undefined && summaryData?.remaining_days !== null ? (
            <p className="text-2xl font-black text-blue-400">残り {summaryData.remaining_days} 日</p>
          ) : (
            <p className="text-base font-bold text-cyan-400 py-0.5">🎯 目標を登録してカウントダウンを開始</p>
          )}
          <p className="text-xs opacity-80">
            {summaryData?.latest_vision?.content 
              ? `【目標】${summaryData.latest_vision.content}`
              : "目標を入力すると日々の進捗が自動計算されます。"}
          </p>
          {summaryData?.latest_vision?.target_date && (
            <p className="text-[10px] opacity-60 font-mono">
              目標達成予定日: {new Date(summaryData.latest_vision.target_date).toLocaleDateString('sv-SE').replace(/-/g, '.')}
            </p>
          )}
        </div>
      ),
      color: "border-blue-500 bg-blue-950/20"
    },
    {
      title: "📊 目標達成率・進捗",
      content: (
        <div className="space-y-2">
          <div className="flex justify-between items-end">
            <div className="text-xs">
              <p className="opacity-60 text-[10px]">目標ペース</p>
              <p className="font-mono text-blue-300">{theoretical.toFixed(2)}%</p>
            </div>
            <div className="text-right">
              <p className="opacity-60 text-[10px]">現在の達成率</p>
              <p className={`text-lg font-black ${delta >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {actual.toFixed(2)}%
              </p>
            </div>
          </div>
          <div className="text-center py-1 bg-black/40 rounded border border-white/10">
            <span className={`text-xs font-bold ${delta >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              ペース差分: {delta >= 0 ? '▲ 順調 ' : '▼ 遅れ '} {Math.abs(delta).toFixed(4)}%
            </span>
          </div>
        </div>
      ),
      color: "border-purple-500 bg-purple-950/20"
    },
    {
      title: "💰 今月の予算・支出",
      content: (
        <div className="space-y-1">
          <p className="text-xl font-black text-amber-400">
            残り予算: {summaryData?.kakeibo_summary?.remaining_budget?.toLocaleString() ?? '---'} 円
          </p>
          <p className="text-xs opacity-80">
            今月の利用: {summaryData?.kakeibo_summary?.total_spent?.toLocaleString() ?? '---'} / {summaryData?.kakeibo_summary?.monthly_budget?.toLocaleString() ?? '---'} 円
          </p>
          <div className="inline-block text-[10px] font-bold px-2 py-0.5 mt-1 rounded bg-black/40 border border-white/10">
            状況: <span className={summaryData?.kakeibo_summary?.status === "順調！" ? "text-green-400" : "text-red-400"}>
              {summaryData?.kakeibo_summary?.status ?? '---'}
            </span>
          </div>
        </div>
      ),
      color: "border-amber-500 bg-amber-950/20"
    },
    {
      title: "🌱 健康・睡眠ログ",
      content: (
        <div className="space-y-1 text-xs">
          <p className="text-sm font-black flex justify-between">
            <span>体調: {summaryData?.latest_health?.excellent ? '絶好調 🚀' : 
            summaryData?.latest_health?.good ? '順調 ✅' : '要ケア 🛠️'}</span>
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
            <p className="text-[10px] text-cyan-400 mt-1">☀️ 朝の活動: {summaryData.latest_health.morning_activity}</p>
          )}
          {summaryData?.latest_health?.note && (
            <p className="opacity-75">{summaryData.latest_health.note}</p>
          )}
        </div>
      ),
      color: "border-emerald-500 bg-emerald-950/20"
    },
    {
      title: "💡 今日の気づき・学び",
      content: (
        <div className="space-y-1">
          <p className="text-sm font-bold text-emerald-400">気づき: {summaryData?.latest_insight?.content || '記録なし'}</p>
          {summaryData?.latest_insight?.action_change && (
            <p className="text-[10px] opacity-80">次の一歩: {summaryData.latest_insight.action_change}</p>
          )}
        </div>
      ),
      color: "border-emerald-500 bg-emerald-950/20"
    }
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, 8000);
    return () => clearInterval(timer);
  }, [slides.length]);

  return (
    <div className="w-full max-w-md group relative">
      <div className="absolute inset-0 grid grid-cols-4 gap-1 opacity-10 pointer-events-none">
        {[...Array(4)].map((_, i) => <div key={i} className="border-l border-white h-full" />)}
      </div>

      <div className={`p-5 rounded-xl border-t-2 border-b-2 shadow-2xl transition-all duration-700 min-h-[140px] flex flex-col justify-between ${slides[currentIndex].color}`}>
        <div>
          <h3 className="text-[11px] font-black tracking-wider uppercase opacity-70 mb-3 flex justify-between">
            <span>{slides[currentIndex].title}</span>
            <span>0{currentIndex + 1} / 0{slides.length}</span>
          </h3>
          <div className="animate-in fade-in slide-in-from-right-4 duration-500">
            {slides[currentIndex].content}
          </div>
        </div>

        <div className="flex gap-1.5 mt-4 justify-center">
          {slides.map((_, i) => (
            <div 
              key={i} 
              className={`h-1 transition-all duration-300 rounded-full ${i === currentIndex ? 'w-6 bg-white' : 'w-1.5 bg-white/20'}`}
            />
          ))}
        </div>
      </div>

      <button 
        onClick={() => setCurrentIndex((prev) => (prev + 1) % slides.length)}
        className="absolute -right-12 top-1/2 -translate-y-1/2 p-2 opacity-0 group-hover:opacity-100 transition-opacity text-white/30 hover:text-white"
      >
        次へ ❯
      </button>
    </div>
  );
}