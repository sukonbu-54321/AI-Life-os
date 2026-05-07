// frontend/components/CoreSlider.tsx
'use client';
import { useState } from 'react';
import { HealthData } from '../services/summary_get';

type CoreSliderProps = {
  latestHealth?: HealthData | null;
};

export default function CoreSlider({ latestHealth }: CoreSliderProps) {
  const [currentIndex, setCurrentIndex] = useState(0);

  // 表示する情報のスライド（将来的に各アプリのAPIから取得）
  const slides = [
    { title: "Today's Schedule", content: "10:00 - 授業開始 / 19:00 - OS開発", color: "bg-blue-50" },
    { title: "Not To Do List", content: "・完璧主義による停滞 ・無目的なSNS ・リソースの分散", color: "bg-red-50" },
    { title: "Asset Status", content: "今月の残高: ¥XXX,XXX / 投資余力: OK", color: "bg-green-50" },
  ];

  if (latestHealth) {
    const healthStatus = [];
    if (latestHealth.excellent) healthStatus.push("絶好調 😊");
    if (latestHealth.good) healthStatus.push("良好 😐");
    if (latestHealth.bad) healthStatus.push("不調 😨");

    slides.unshift({
      title: "Latest Health",
      content: `状態: ${healthStatus.join(', ') || '不明'} \nメモ: ${latestHealth.note || 'なし'}`,
      color: "bg-teal-50"
    });
  }

  const nextSlide = () => setCurrentIndex((prev) => (prev + 1) % slides.length);

  return (
    <div className="w-full max-w-md overflow-hidden rounded-xl border shadow-inner bg-white">
      <div className={`p-6 transition-all duration-500 ${slides[currentIndex].color}`}>
        <h3 className="text-xs font-bold text-gray-500 uppercase mb-2">
            {slides[currentIndex].title}
        </h3>
        <p className="text-lg font-bold text-gray-800 whitespace-pre-wrap">
            {slides[currentIndex].content}
        </p>
      </div>
      <button 
        onClick={nextSlide}
        className="w-full py-2 bg-gray-100 text-gray-400 text-xs hover:bg-gray-200 transition-colors"
      >
        次の情報を表示 ➔
      </button>
    </div>
  );
}