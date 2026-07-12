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
  const [theme, setTheme] = useState<string>('zen');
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
    const savedTheme = localStorage.getItem('my_life_os_theme') || 'zen';
    setTheme(savedTheme);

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
    if (theme === 'zen') return 'bg-slate-50 text-slate-800 font-simple';
    if (theme === 'universal') return 'bg-[#0f172a] text-slate-100 font-universal';
    return 'bg-[#050505] text-white font-laferrari';
  };

  const getHUDColorClass = () => {
    if (theme === 'zen') return 'bg-white border-slate-200 text-slate-800 shadow-sm';
    if (theme === 'universal') return 'bg-[#1e293b] border-blue-700/60 text-white shadow-md';
    return 'bg-black border-red-600/40 text-white shadow-[0_0_15px_rgba(220,38,38,0.25)]';
  };

  const isBrainBuffActive = summary?.brain_buff ?? false;

  if (!isLoggedIn) {
    return (
      <div 
        suppressHydrationWarning 
        className={`min-h-screen transition-all duration-1000 p-8 ${getThemeBgClass()} flex flex-col items-center justify-center relative overflow-hidden`}
      >
        <div className="z-10 flex flex-col items-center gap-6">
          <div className="text-center">
            <h1 className="text-3xl font-black tracking-tighter uppercase mb-1">
              AI Life-OS
            </h1>
            <p className="text-[10px] font-mono tracking-[0.25em] opacity-40 uppercase">
              Secure Gateway // {theme === 'zen' ? 'SIMPLE' : theme === 'universal' ? 'UNIVERSAL' : 'LAFERRARI CYBERPUNK'}
            </p>
          </div>
          
          <AuthModal theme={theme} inline={true} onAuthChange={refreshDashboard} />

          <ThemeSelector currentTheme={theme} onThemeChange={handleThemeChange} />
        </div>
      </div>
    );
  }

  return (
    <div 
      suppressHydrationWarning 
      className={`w-full transition-all duration-1000 p-6 ${getThemeBgClass()} flex flex-col items-center relative min-h-screen lg:h-screen lg:max-h-screen lg:overflow-hidden`}
    >
      {/* 脳バフ発動中のオーラ演出背景エフェクト */}
      {isBrainBuffActive && (
        <div className="absolute inset-0 bg-gradient-to-r from-orange-500/10 via-amber-500/5 to-yellow-500/10 pointer-events-none animate-pulse z-0 shadow-[inset_0_0_100px_rgba(249,115,22,0.25)]" />
      )}

      {/* ヘッダーセクション */}
      <div className="w-full max-w-7xl flex flex-col sm:flex-row justify-between items-center gap-4 mb-4 z-10 border-b border-white/10 pb-2">
        <h1 className="text-xl font-black tracking-tighter uppercase opacity-85">
          AI Life-OS // {theme === 'zen' ? 'SIMPLE MODE' : theme === 'universal' ? 'UNIVERSAL MODE' : 'LAFERRARI CYBERPUNK'}
        </h1>
        <div className="flex items-center gap-4">
          <AuthModal theme={theme} onAuthChange={() => refreshDashboard()} />
          <ThemeSelector currentTheme={theme} onThemeChange={handleThemeChange} />
        </div>
      </div>
      
      <div className="w-full max-w-7xl z-10 flex-1 lg:overflow-hidden lg:h-[calc(100vh-100px)]">
        
        {/* Main 3-Column Layout (PC: 4-4-4 Equal Spans) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch lg:h-full lg:max-h-full pb-4">
          
          {/* ==================== LEFT COLUMN (lg:col-span-4) ==================== */}
          <div className="lg:col-span-4 lg:h-full lg:overflow-y-auto space-y-4 pr-1 scrollbar-thin">
            
            {/* 比較切り替え (Timeline Switcher) */}
            <div className={`p-3 rounded-2xl border ${theme === 'zen' ? 'bg-white border-slate-200 text-slate-800' : theme === 'universal' ? 'bg-[#1e293b] border-blue-700/60 text-white' : 'bg-[#0a0a0a] border-red-600/40 text-white shadow-[0_0_15px_rgba(220,38,38,0.2)]'} flex justify-between items-center gap-4`}>
              <span className="text-[10px] font-bold opacity-50 uppercase tracking-widest pl-2">Timeline Range</span>
              <div className={`flex p-0.5 rounded-full shadow-md select-none ${theme === 'zen' ? 'bg-slate-100 border border-slate-200' : 'bg-black/40 border border-gray-800'}`}>
                {[
                  { id: 'all', label: '目標全期間' },
                  { id: 'year', label: '今年' },
                  { id: 'month', label: '今月' },
                  { id: 'week', label: '今週' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setSelectedPeriod(tab.id)}
                    className={`px-4 py-1.5 rounded-full text-[10px] font-bold transition-all duration-300 ${
                      selectedPeriod === tab.id
                        ? theme === 'zen'
                          ? 'bg-slate-300 text-slate-900 shadow-sm'
                          : theme === 'universal'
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
            <div className="space-y-4">
              <MagicConsole onParsed={refreshDashboard} />
            </div>

            {/* 進歩バー ＆ To Do List ＆ Not To Do List (CoreHUD) */}
            <CoreHUD 
              remainingDays={summary?.remaining_days ?? 0}
              mission={summary?.the_one_thing || "目標を入力してください"} 
              progress={summary?.progress ?? 0} 
              notToDoList={["SNSのタイムラインを見る", "完璧なCSSデザインに時間をかける"]} 
              timeColorClass={getHUDColorClass()}
              targetDate={summary?.latest_vision?.target_date}
            />

            {/* AIカレンダー ＆ AI参謀 (Stack vertically to fit 33% width column gracefully) */}
            <div className="grid grid-cols-1 gap-6">
              <AICalendar />
              <AIChat 
                brainBuff={summary?.brain_buff}
                debugAlert={summary?.debug_alert}
                kakeiboStatus={summary?.kakeibo_summary?.status}
                onCommitComplete={refreshDashboard}
              />
            </div>

          </div>

          {/* ==================== CENTER COLUMN (lg:col-span-4) ==================== */}
          <div className="lg:col-span-4 lg:h-full lg:overflow-y-auto space-y-4 pr-1 scrollbar-thin">
            
            {/* カルカーセル (CoreSlider - 統合の重要簡潔要素表示欄) */}
            <div className={`border rounded-3xl p-5 ${theme === 'zen' ? 'bg-white border-slate-200 text-slate-800' : theme === 'universal' ? 'bg-[#1e293b] border-blue-700/60 text-white' : 'bg-[#0a0a0a] border-red-600/40 text-white shadow-[0_0_15px_rgba(220,38,38,0.2)]'}`}>
              <h3 className="text-left text-[9px] font-black tracking-widest text-cyan-400 uppercase mb-3 select-none">Information Stream</h3>
              <div className="h-[200px] overflow-hidden">
                <CoreSlider summaryData={summary} />
              </div>
            </div>

            {/* DB保存レコード統計 */}
            <div className="space-y-4">
            <SyncController onSyncComplete={refreshDashboard} />
            </div>
          </div>

          {/* ==================== RIGHT COLUMN (lg:col-span-4) ==================== */}
          <div className="lg:col-span-4 lg:h-full lg:overflow-y-auto space-y-4 pr-1 scrollbar-thin">
            
            {/* SELF INVESTMENT & LOGS HUB */}
            <div className={`border rounded-3xl p-4 shadow-xl ${theme === 'zen' ? 'bg-white border-slate-200 text-slate-800' : theme === 'universal' ? 'bg-[#1e293b] border-blue-700/60 text-white' : 'bg-[#0a0a0a] border-red-600/40 text-white shadow-[0_0_15px_rgba(220,38,38,0.2)]'}`}>
              <h3 className="text-center text-[10px] font-black tracking-widest uppercase mb-3 text-cyan-400">SELF INVESTMENT</h3>
              
              <div className={`flex p-0.5 rounded-xl gap-1 mb-4 select-none ${theme === 'zen' ? 'bg-slate-100 border border-slate-200' : 'bg-gray-900 border border-gray-800'}`}>
                {[
                  { id: 'study', label: '📈 PDCA' },
                  { id: 'kakeibo', label: '💰 家計簿' },
                  { id: 'health', label: '🌱 健康' },
                  { id: 'vision', label: '🔮 目標' },
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveInputTab(tab.id as any)}
                    className={`flex-1 py-1.5 rounded-lg text-[9px] font-bold transition-all ${
                      activeInputTab === tab.id
                        ? theme === 'zen'
                          ? 'bg-slate-300 text-slate-900 shadow-sm'
                          : theme === 'universal'
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'bg-red-600 text-white shadow-[0_0_10px_rgba(220,38,38,0.4)]'
                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              
              <div className="flex justify-center items-center">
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
            <AppLauncher theme={theme} />

          </div>

        </div>

      </div>
    </div>
  );
}