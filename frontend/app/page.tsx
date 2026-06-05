// frontend/app/page.tsx
'use client';
import { useState, useEffect } from 'react';
import HealthInputComponent from '../components/HealthInput';
import VisionInputComponent from '../components/VisionInput';
import CoreHUD from '../components/CoreHUD';
import CoreSlider from '../components/CoreSlider';
import AppLauncher from '../components/AppLauncher';
import { fetchSummary, SummaryData } from '../services/summary_get';
import SelfUpdateInput from '@/components/SelfUpdateInput';
import InsightInput from '@/components/InsightInput';
import KakeiboInput from '@/components/KakeiboInput';
import AIChat from '@/components/AIChat';

export default function Home() {
  const [summary, setSummary] = useState<SummaryData | null>(null);

  const getInitialBgClass = () => {
    const hour = new Date().getHours();
    if (hour >= 8 && hour < 13) return 'bg-cyan-950 border-cyan-800';
    if (hour >= 13 && hour < 19) return 'bg-orange-950 border-orange-800';
    return 'bg-blue-950 border-blue-800';
  };

  const [timeColor] = useState(getInitialBgClass);

  const refreshDashboard = async () => {
    try {
      const result = await fetchSummary();
      if (result.success) {
        setSummary(result.data);
      }
    } catch (e) {
      console.warn("ダッシュボード更新失敗", e);
    }
  };

  useEffect(() => {
    let ignore = false;
    const fetchInitialData = async () => {
      try {
        const result = await fetchSummary();
        if (!ignore && result.success) {
          setSummary(result.data);
        }
      } catch (e) {
        console.warn("ダッシュボード更新失敗", e);
      }
    };
    fetchInitialData();
    
    return () => {
      ignore = true;
    };
  }, []);

  return (
    <div suppressHydrationWarning className={`min-h-screen transition-colors duration-1000 p-8 font-sans ${timeColor} text-white`}>
      <h1 className="text-2xl font-black text-center mb-10 tracking-tighter opacity-50 uppercase">
        AI Life-OS // System-Active
      </h1>
      
      <div className="flex flex-col items-center gap-10">
        
        {/* 最上段：情報の核 */}
        <CoreHUD 
          remainingDays={summary?.remaining_days ?? 0}
          mission={summary?.the_one_thing || "目標を入力してください"} 
          progress={summary?.progress || 0} 
          notToDoList={["SNSのタイムラインを見る", "完璧なCSSデザインに時間をかける"]} 
          timeColorClass={timeColor.replace('bg-', 'bg-opacity-50 bg-')}
          targetDate={summary?.latest_vision?.target_date}
        />

        {/* 中段：インフォメーションストリーム ＆ AI戦略参謀チャット */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-4xl">
          <div className="flex flex-col items-center">
            <h3 className="text-center text-xs font-bold opacity-50 mb-2 italic">Integrated Information Stream</h3>
            <CoreSlider summaryData={summary} />
          </div>
          <div className="flex flex-col items-center">
            <h3 className="text-center text-xs font-bold opacity-50 mb-2 italic">Strategic AI Counselor</h3>
            <AIChat />
          </div>
        </div>

        {/* 下段：インプットパネル */}
        <div className="w-full max-w-4xl">
          <h3 className="text-center text-xs font-bold opacity-50 mb-4 italic">Control Interface & Loggers</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <VisionInputComponent onResult={() => refreshDashboard()} />
            <HealthInputComponent onResult={() => refreshDashboard()} />
            <SelfUpdateInput onResult={() => refreshDashboard()} />
            <InsightInput onResult={() => refreshDashboard()} />
            <KakeiboInput onResult={() => refreshDashboard()} />
          </div>
        </div>

        {/* 最下段：ランチャー */}
        <AppLauncher />
      </div>
    </div>
  );
}