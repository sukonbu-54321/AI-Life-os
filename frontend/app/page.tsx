// frontend/app/page.tsx
'use client';

import { useState, useEffect, useCallback } from 'react';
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
import ThemeSelector from '../components/ThemeSelector';
import MagicConsole from '../components/MagicConsole';
import AuthModal from '../components/AuthModal';

export default function Home() {
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [selectedPeriod, setSelectedPeriod] = useState<string>('all');
  const [theme, setTheme] = useState<string>('universal');
  const [activeInputTab, setActiveInputTab] = useState<'study' | 'kakeibo' | 'health' | 'vision'>('study');
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);

  const refreshDashboard = useCallback(async (period: string = selectedPeriod) => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('my_life_os_token');
      setIsLoggedIn(!!token);
      if (!token) return;
    }
    try {
      const result = await fetchSummary(period);
      if (result.success) {
        setSummary(result.data);
      }
    } catch (e) {
      console.warn("ダッシュボード更新失敗", e);
    }
  }, [selectedPeriod]);

  useEffect(() => {
    refreshDashboard(selectedPeriod);
  }, [selectedPeriod, refreshDashboard]);

  useEffect(() => {
    const savedTheme = localStorage.getItem('my_life_os_theme');
    const validTheme = savedTheme === 'laferrari' ? 'laferrari' : 'universal';
    setTheme(validTheme);

    const token = localStorage.getItem('my_life_os_token');
    setIsLoggedIn(!!token);

    // PWA Service Worker の自律登録
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then((reg) => console.log('[PWA] ServiceWorker registered with scope:', reg.scope))
        .catch((err) => console.warn('[PWA] ServiceWorker registration failed:', err));
    }
  }, []);

  const handleThemeChange = (newTheme: string) => {
    setTheme(newTheme);
    localStorage.setItem('my_life_os_theme', newTheme);
  };

  const getThemeBgClass = () => {
    if (theme === 'universal') return 'bg-[#0f172a] text-slate-100 font-universal';
    return 'bg-[#050505] text-white font-laferrari';
  };

  const getHUDColorClass = () => {
    if (theme === 'universal') return 'bg-[#1e293b] border-blue-700/60 text-white shadow-md';
    return 'bg-black border-red-600/40 text-white shadow-[0_0_15px_rgba(220,38,38,0.25)]';
  };

  const getCardStyle = () => {
    if (theme === 'universal') return 'bg-[#1e293b] border-2 border-blue-700/60 text-white shadow-md';
    return 'bg-[#0a0a0a] border-2 border-red-600/40 text-white shadow-[0_0_15px_rgba(220,38,38,0.2)]';
  };

  const isBrainBuffActive = summary?.brain_buff ?? false;

  if (!isLoggedIn) {
    return (
      <div 
        suppressHydrationWarning 
        className={`min-h-screen transition-all duration-1000 p-8 pb-20 ${getThemeBgClass()} flex flex-col items-center justify-center relative overflow-hidden`}
      >
        <div className="z-10 flex flex-col items-center gap-6">
          <div className="text-center">
            <h1 className="text-3xl font-black tracking-tighter uppercase mb-1">
              AI Life-OS
            </h1>
            <p className="text-[10px] font-mono tracking-[0.25em] opacity-50 uppercase">
              Secure Gateway // {theme === 'universal' ? 'UNIVERSAL MODE' : 'LAFERRARI CYBERPUNK'}
            </p>
          </div>
          
          <AuthModal theme={theme} inline={true} onAuthChange={refreshDashboard} />

          <ThemeSelector currentTheme={theme} onThemeChange={handleThemeChange} />
        </div>
      </div>
    );
  }

  return (
    <main 
      suppressHydrationWarning 
      className={`min-h-screen lg:h-screen lg:overflow-hidden flex flex-col ${getThemeBgClass()} relative`}
    >
      {/* 脳バフ発動中のオーラ演出背景エフェクト */}
      {isBrainBuffActive && (
        <div className="absolute inset-0 bg-gradient-to-r from-orange-500/10 via-amber-500/5 to-yellow-500/10 pointer-events-none animate-pulse z-0 shadow-[inset_0_0_100px_rgba(249,115,22,0.25)]" />
      )}

      {/* ヘッダーセクション（高さ固定 shrink-0） */}
      <header className="shrink-0 w-full px-4 py-2 flex flex-col sm:flex-row justify-between items-center gap-2 border-b border-white/10 z-10">
        <h1 className="text-base sm:text-lg font-black tracking-tighter uppercase opacity-85">
          AI Life-OS // {theme === 'universal' ? 'UNIVERSAL MODE' : 'LAFERRARI CYBERPUNK'}
        </h1>
        <div className="flex items-center gap-3">
          <AuthModal theme={theme} onAuthChange={() => refreshDashboard()} />
          <ThemeSelector currentTheme={theme} onThemeChange={handleThemeChange} />
        </div>
      </header>
      
      {/* メインの3カラム領域（残りの高さを使い切る flex-1 min-h-0） */}
      <div className="flex-1 min-h-0 w-full p-2 sm:p-3 overflow-y-auto lg:overflow-hidden">
        <div className="flex flex-col lg:grid lg:grid-cols-3 gap-3 items-stretch lg:h-full lg:max-h-full pb-16 lg:pb-0">
          
          {/* ==================== 📱スマホ順位1位: 左カラム（入力・目標・直近のアクション） ==================== */}
          <div className="flex flex-col gap-2.5 min-h-0 lg:h-full lg:overflow-y-auto pr-0.5 scrollbar-thin">
            
            {/* 比較切り替え */}
            <div className={`p-2.5 rounded-xl ${getCardStyle()} flex justify-between items-center gap-3 shrink-0`}>
              <span className="text-[10px] font-bold opacity-70 uppercase tracking-wider pl-1">表示期間</span>
              <div className="flex p-0.5 rounded-full shadow-inner select-none bg-black/40 border border-gray-800">
                {[
                  { id: 'all', label: '全期間' },
                  { id: 'year', label: '今年' },
                  { id: 'month', label: '今月' },
                  { id: 'week', label: '今週' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setSelectedPeriod(tab.id)}
                    className={`px-3 py-1 rounded-full text-[10px] font-bold transition-all duration-300 ${
                      selectedPeriod === tab.id
                        ? theme === 'universal'
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'bg-red-600 text-white shadow-[0_0_10px_rgba(220,38,38,0.4)]'
                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 連携入力欄 (Magic Input Console) */}
            <div className="shrink-0">
              <MagicConsole onParsed={refreshDashboard} />
            </div>

            {/* 進歩バー ＆ To Do List ＆ Not To Do List (CoreHUD) */}
            <div className="shrink-0">
              <CoreHUD 
                remainingDays={summary?.remaining_days ?? 0}
                mission={summary?.the_one_thing || "目標を入力してください"} 
                progress={summary?.progress ?? 0} 
                notToDoList={["SNSのタイムラインを長々と見る", "過度なマルチタスクを行う"]} 
                timeColorClass={getHUDColorClass()}
                targetDate={summary?.latest_vision?.target_date}
              />
            </div>

            {/* AIカレンダー（内部スクロール） */}
            <div className="flex-1 min-h-[260px] flex flex-col">
              <AICalendar />
            </div>

          </div>

          {/* ==================== 📱スマホ順位2位: 中央カラム（ステータス・同期・AI参謀） ==================== */}
          <div className="flex flex-col gap-2.5 min-h-0 lg:h-full lg:overflow-y-auto pr-0.5 scrollbar-thin">
            
            {/* カルーセル (CoreSlider) */}
            <div className={`rounded-2xl p-3.5 ${getCardStyle()} shrink-0`}>
              <h3 className="text-left text-[10px] font-bold tracking-wider text-cyan-400 uppercase mb-2 select-none">お知らせ・ステータス</h3>
              <div className="h-[175px] overflow-hidden">
                <CoreSlider summaryData={summary} />
              </div>
            </div>

            {/* DB保存レコード統計 (Database Sync Center) */}
            <div className="shrink-0">
              <SyncController onSyncComplete={refreshDashboard} />
            </div>

            {/* AI参謀ホットライン (AIChat 内部スクロール) */}
            <div className="flex-1 min-h-[280px] flex flex-col">
              <AIChat 
                brainBuff={summary?.brain_buff}
                debugAlert={summary?.debug_alert}
                kakeiboStatus={summary?.kakeibo_summary?.status}
                onCommitComplete={refreshDashboard}
              />
            </div>
          </div>

          {/* ==================== 📱スマホ順位3位: 右カラム（ディープワーク・ランチャー） ==================== */}
          <div className="flex flex-col gap-2.5 min-h-0 lg:h-full lg:overflow-y-auto pr-0.5 scrollbar-thin">
            
            {/* 各種データ入力ハブ */}
            <div className={`rounded-2xl p-3.5 ${getCardStyle()} flex-1 min-h-[340px] flex flex-col justify-between`}>
              <div className="shrink-0">
                <h3 className="text-center text-[10px] font-black tracking-wider uppercase mb-2 text-cyan-400">データ入力</h3>
                
                <div className="flex p-0.5 rounded-xl gap-1 mb-3 select-none bg-gray-900 border border-gray-800">
                  {[
                    { id: 'study', label: '📈 PDCA' },
                    { id: 'kakeibo', label: '💰 家計簿' },
                    { id: 'health', label: '🌱 健康' },
                    { id: 'vision', label: '🔮 目標' },
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveInputTab(tab.id as any)}
                      className={`flex-1 py-2 min-h-[38px] rounded-lg text-xs font-bold transition-all active:scale-95 flex items-center justify-center ${
                        activeInputTab === tab.id
                          ? theme === 'universal'
                            ? 'bg-blue-600 text-white shadow-md'
                            : 'bg-red-600 text-white shadow-[0_0_10px_rgba(220,38,38,0.4)]'
                          : 'text-gray-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
              
              <div className="flex-1 min-h-0 flex justify-center items-center">
                {activeInputTab === 'study' && <SelfUpdateInput brainBuff={summary?.brain_buff} onResult={refreshDashboard} />}
                {activeInputTab === 'kakeibo' && (
                  <KakeiboInput
                    freeDefenseBalance={summary?.kakeibo_summary?.free_defense_balance}
                    kakeiboStatus={summary?.kakeibo_summary?.status}
                    onResult={refreshDashboard}
                  />
                )}
                {activeInputTab === 'health' && <HealthInputComponent onResult={refreshDashboard} />}
                {activeInputTab === 'vision' && <VisionInputComponent onResult={refreshDashboard} />}
              </div>
            </div>

            {/* 統合アプリへのリンク一覧 (AppLauncher) */}
            <div className="shrink-0">
              <AppLauncher theme={theme} />
            </div>

          </div>

        </div>
      </div>
    </main>
  );
}