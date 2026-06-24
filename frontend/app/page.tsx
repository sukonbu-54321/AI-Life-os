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
import KakeiboInput from '@/components/KakeiboInput';
import AIChat from '@/components/AIChat';
import SyncController from '@/components/SyncController';
import AICalendar from '@/components/AICalendar';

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

  const isBrainBuffActive = summary?.brain_buff ?? false;

  return (
    <div 
      suppressHydrationWarning 
      className={`min-h-screen transition-all duration-1000 p-8 font-sans ${timeColor} text-white flex flex-col items-center relative overflow-hidden`}
    >
      {/* 脳バフ発動中のオーラ演出背景エフェクト */}
      {isBrainBuffActive && (
        <div className="absolute inset-0 bg-gradient-to-r from-orange-500/10 via-amber-500/5 to-yellow-500/10 pointer-events-none animate-pulse z-0 shadow-[inset_0_0_100px_rgba(249,115,22,0.25)]" />
      )}

      <h1 className="text-2xl font-black text-center mb-6 tracking-tighter opacity-50 uppercase z-10">
        AI Life-OS // System-Active
      </h1>
      
      <div className="flex flex-col items-center gap-6 w-full max-w-5xl z-10">
        
        {/* 最上段：情報の核 */}
        <CoreHUD 
          remainingDays={summary?.remaining_days ?? 0}
          mission={summary?.the_one_thing || "目標を入力してください"} 
          progress={summary?.progress ?? 0} 
          notToDoList={["SNSのタイムラインを見る", "完璧なCSSデザインに時間をかける"]} 
          timeColorClass={timeColor.replace('bg-', 'bg-opacity-50 bg-')}
          targetDate={summary?.latest_vision?.target_date}
        />

        {/* コミット・同期コントロール */}
        <SyncController onSyncComplete={() => refreshDashboard()} />

        {/* 最上段：AI参謀・フブキの壁打ち ＆ 思考整理ハブ */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-5xl">
          <div className="md:col-span-2 flex justify-center">
            <AIChat 
              brainBuff={summary?.brain_buff}
              debugAlert={summary?.debug_alert}
              kakeiboStatus={summary?.kakeibo_summary?.status}
              onCommitComplete={() => refreshDashboard()}
            />
          </div>
          <div className="flex flex-col items-center justify-center bg-black bg-opacity-20 border border-gray-800 rounded-2xl p-4">
            <h3 className="text-center text-xs font-bold opacity-50 mb-2 italic">Integrated Information Stream</h3>
            <CoreSlider summaryData={summary} />
          </div>
        </div>

        {/* 中段：AIカレンダーモジュール ＆ 自己投資PDCA ✖ 資料化エディタ */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 w-full max-w-5xl">
          {/* 中段左: AIカレンダーモジュール (2 columns) */}
          <div className="lg:col-span-2 flex justify-center">
            <AICalendar />
          </div>
          {/* 中段右: 自己投資 ✖ 資料化エディタ (3 columns) */}
          <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
            <SelfUpdateInput 
              brainBuff={summary?.brain_buff}
              onResult={() => refreshDashboard()}
            />
            <VisionInputComponent 
              onResult={() => refreshDashboard()}
            />
          </div>
        </div>

        {/* 下段：お金の5つの力メーター ＆ ライフステータス ✖ 画像 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-5xl">
          <KakeiboInput 
            freeDefenseBalance={summary?.kakeibo_summary?.free_defense_balance}
            kakeiboStatus={summary?.kakeibo_summary?.status}
            onResult={() => refreshDashboard()}
          />
          <HealthInputComponent 
            onResult={() => refreshDashboard()}
          />
        </div>

        {/* 最下段：ランチャー */}
        <AppLauncher />
      </div>
    </div>
  );
}