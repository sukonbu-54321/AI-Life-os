'use client';
import { useState, useEffect } from 'react';
import { SummaryData } from '../services/summary_get';

type CoreSliderProps = {
  summaryData: SummaryData | null;
};

export default function CoreSlider({ summaryData }: CoreSliderProps) {
  const [currentIndex, setCurrentIndex] = useState(0);

  const actual = summaryData?.progress ?? 0;
  const theoretical = actual <= 0 ? 0 : (summaryData?.theoretical_progress ?? 0);
  const delta = actual <= 0 ? 0 : (summaryData?.delta ?? 0);

  const visionTargetDate = summaryData?.latest_vision?.target_date || summaryData?.latest_vision?.targetDate;
  const hasVisionTarget = Boolean(
    visionTargetDate &&
    summaryData?.remaining_days !== undefined &&
    summaryData?.remaining_days !== null
  );

  const slides = [
    {
      title: "⏱️ 目標期限と残り日数",
      content: (
        <div className="space-y-1">
          {hasVisionTarget ? (
            <p className="text-2xl font-black text-cyan-400">残り {summaryData?.remaining_days} 日</p>
          ) : (
            <p className="text-sm sm:text-base font-bold text-cyan-400 py-0.5">🎯 目標を登録してカウントダウンを開始</p>
          )}
          <p className="text-xs text-[#cbd5e1] truncate">
            {summaryData?.latest_vision?.content
              ? `【目標】${summaryData.latest_vision.content}`
              : "目標を入力すると日々の進捗が自動計算されます。"}
          </p>
          {visionTargetDate && (
            <p className="text-[10px] text-[#9ca3af] font-mono">
              目標達成予定日: {new Date(visionTargetDate).toLocaleDateString('sv-SE').replace(/-/g, '.')}
            </p>
          )}
        </div>
      ),
      color: "border-cyan-500/45 border-t-white/20 bg-[var(--hud-input)]"
    },
    {
      title: "📊 目標達成率・進捗",
      content: (
        <div className="space-y-1.5">
          <div className="flex justify-between items-end">
            <div className="text-xs">
              <p className="text-[#9ca3af] text-[10px]">目標ペース</p>
              <p className="font-mono text-cyan-300">{theoretical.toFixed(2)}%</p>
            </div>
            <div className="text-right">
              <p className="text-[#9ca3af] text-[10px]">現在の達成率</p>
              <p className={`text-lg font-black ${delta >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {actual.toFixed(2)}%
              </p>
            </div>
          </div>
          <div className="text-center py-1 bg-black/35 hud-chamfer-sm border border-white/10">
            <span className={`text-xs font-bold ${delta >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              ペース差分: {delta >= 0 ? '▲ 順調 ' : '▼ 遅れ '} {Math.abs(delta).toFixed(4)}%
            </span>
          </div>
        </div>
      ),
      color: "border-cyan-500/45 border-t-white/20 bg-[var(--hud-input)]"
    },
    {
      title: "💰 今月の予算・支出",
      content: (
        <div className="space-y-1">
          <p className="text-xl font-black text-amber-400">
            残り予算: {summaryData?.kakeibo_summary?.remaining_budget?.toLocaleString() ?? '---'} 円
          </p>
          <p className="text-xs text-[#cbd5e1]">
            今月の利用: {summaryData?.kakeibo_summary?.total_spent?.toLocaleString() ?? '---'} / {summaryData?.kakeibo_summary?.monthly_budget?.toLocaleString() ?? '---'} 円
          </p>
          <div className="inline-block text-[10px] font-bold px-2 py-0.5 mt-0.5 hud-chamfer-sm bg-black/35 border border-white/10">
            状況: <span className={summaryData?.kakeibo_summary?.status === "順調！" ? "text-emerald-400" : summaryData?.kakeibo_summary?.status === "要警戒！" ? "text-red-400" : "text-[#9ca3af]"}>
              {summaryData?.kakeibo_summary?.status ?? '未設定'}
            </span>
          </div>
        </div>
      ),
      color: "border-amber-500/45 border-t-amber-300/40 bg-[var(--hud-input)]"
    },
    {
      title: "🌱 健康・睡眠ログ",
      content: (
        <div className="space-y-1 text-xs">
          <p className="text-sm font-black flex justify-between text-[#f1f5f9]">
            <span>体調: {summaryData?.latest_health
              ? (summaryData.latest_health.excellent ? '絶好調 🚀' : summaryData.latest_health.good ? '順調 ✅' : '要ケア 🛠️')
              : '未記録'}</span>
            {(summaryData?.latest_health?.sleep_hours !== undefined && summaryData?.latest_health?.sleep_hours !== null) ? (
              <span className="text-emerald-400 font-mono">睡眠: {summaryData.latest_health.sleep_hours}時間</span>
            ) : summaryData?.latest_health?.sleep_score ? (
              <span className="text-emerald-400 font-mono">睡眠: {summaryData.latest_health.sleep_score}点</span>
            ) : null}
          </p>
          {summaryData?.latest_health?.sleep_note && (
            <p className="text-[#9ca3af] italic text-[10px] truncate">({summaryData.latest_health.sleep_note})</p>
          )}
          {summaryData?.latest_health?.morning_activity && (
            <p className="text-[10px] text-cyan-400 truncate">☀️ 朝の活動: {summaryData.latest_health.morning_activity}</p>
          )}
          {summaryData?.latest_health?.note && (
            <p className="text-[#cbd5e1] truncate">{summaryData.latest_health.note}</p>
          )}
        </div>
      ),
      color: "border-emerald-500/45 border-t-emerald-300/40 bg-[var(--hud-input)]"
    },
    {
      title: "💡 今日の気づき・学び",
      content: (
        <div className="space-y-1">
          <p className="text-sm font-bold text-emerald-400 line-clamp-2">
            気づき: {summaryData?.latest_insight?.content || '記録なし'}
          </p>
          {summaryData?.latest_insight?.action_change && (
            <p className="text-[10px] text-[#cbd5e1] truncate">次の一歩: {summaryData.latest_insight.action_change}</p>
          )}
        </div>
      ),
      color: "border-emerald-500/45 border-t-emerald-300/40 bg-[var(--hud-input)]"
    }
  ];

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % slides.length);
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, 8000);
    return () => clearInterval(timer);
  }, [slides.length]);

  return (
    <div className="w-full h-full group relative">
      <div className="absolute inset-0 grid grid-cols-4 gap-1 opacity-10 pointer-events-none">
        {[...Array(4)].map((_, i) => <div key={i} className="border-l border-white h-full" />)}
      </div>

      <div className={`p-3.5 sm:p-4 hud-chamfer-sm border shadow-xl transition-all duration-500 h-full min-h-[160px] flex flex-col justify-between text-[#f1f5f9] ${slides[currentIndex].color}`}>
        <div className="min-h-0">
          <h3 className="text-[11px] font-black tracking-wider uppercase text-[#cbd5e1] mb-2 flex justify-between items-center">
            <span className="truncate pr-2">{slides[currentIndex].title}</span>
            <span className="font-mono text-[#9ca3af] shrink-0">0{currentIndex + 1} / 0{slides.length}</span>
          </h3>
          <div className="animate-in fade-in slide-in-from-right-4 duration-500">
            {slides[currentIndex].content}
          </div>
        </div>

        {/* ボックス内に収まるナビゲーションコントロール */}
        <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="前のスライド"
            className="px-2 py-0.5 text-[10px] font-bold text-[#9ca3af] hover:text-[#f1f5f9] bg-black/30 hover:bg-white/10 border border-white/10 hud-chamfer-sm transition-all cursor-pointer shrink-0"
          >
            ❮ 前へ
          </button>

          <div className="flex gap-1.5 justify-center items-center">
            {slides.map((slide, i) => (
              <button
                key={slide.title}
                type="button"
                onClick={() => setCurrentIndex(i)}
                aria-label={`スライド ${i + 1}: ${slide.title}`}
                className={`h-1.5 transition-all duration-300 rounded-full cursor-pointer ${
                  i === currentIndex
                    ? 'w-6 bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]'
                    : 'w-1.5 bg-white/25 hover:bg-white/45'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleNext}
            aria-label="次のスライド"
            className="px-2 py-0.5 text-[10px] font-bold text-cyan-300 hover:text-[#f1f5f9] bg-cyan-950/40 hover:bg-cyan-600/40 border border-cyan-500/35 hud-chamfer-sm transition-all cursor-pointer shrink-0"
          >
            次へ ❯
          </button>
        </div>
      </div>
    </div>
  );
}
