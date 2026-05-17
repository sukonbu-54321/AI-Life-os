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

export default function Home() {
  const [summary, setSummary] = useState<SummaryData | null>(null);

  // 描画が始まる前に、現在の時間から背景色を決定する関数
  const getInitialBgClass = () => {
    const hour = new Date().getHours();
    if (hour >= 8 && hour < 13) return 'bg-cyan-950 border-cyan-800';
    if (hour >= 13 && hour < 19) return 'bg-orange-950 border-orange-800';
    return 'bg-blue-950 border-blue-800';
  };

  // 初期値として関数を渡すことで、一回目の描画から正しい色が適用される
  // ハイドレーション時の警告は suppressHydrationWarning で抑制する
  const [timeColor] = useState(getInitialBgClass);

  // 【保守性(Maintainability)】データ取得ロジックを関数化し、各子コンポーネントの更新完了時に再利用。状態の同期を容易にする設計。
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

  // 2. 初回読み込み時にデータを取得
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
    // 【可用性(Availability)】時間帯による動的な背景変更と、Next.jsのハイドレーション挙動を共存させる。
    <div suppressHydrationWarning className={`min-h-screen transition-colors duration-1000 p-8 font-sans ${timeColor} text-white`}>
      <h1 className="text-2xl font-black text-center mb-10 tracking-tighter opacity-50 uppercase">
        AI Life-OS // System-Active
      </h1>
      
      <div className="flex flex-col items-center gap-10">
        
        {/* 最上段：情報の核 */}
        <CoreHUD 
          remainingDays={summary ? Math.ceil((new Date('2028-04-01').getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)) : 0}
          mission={summary?.the_one_thing || "目標を入力してください"} 
          progress={summary?.progress || 0} 
          notToDoList={["SNSのタイムラインを見る", "完璧なCSSデザインに時間をかける"]} 
          timeColorClass={timeColor.replace('bg-', 'bg-opacity-50 bg-')}
        />

        {/* 中央：スライダー（将来的に統合アプリの重要情報を集約） */}
        <div className="w-full max-w-md">
            <h3 className="text-center text-xs font-bold opacity-50 mb-2 italic">Integrated Information Stream</h3>
            <CoreSlider summaryData={summary} />
        </div>

        {/* 入力系コンポーネント */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-4xl">
          <VisionInputComponent />
          {/* 送信が成功したら、ダッシュボード全体を再描画する */}
          <HealthInputComponent onResult={() => refreshDashboard()} />
          <SelfUpdateInput onResult={() => refreshDashboard()} />
          <InsightInput onResult={() => refreshDashboard()} />

        </div>

        {/* 下段：ランチャー */}
        <AppLauncher />
      </div>
    </div>
  );
}