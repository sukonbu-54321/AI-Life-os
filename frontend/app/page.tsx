// frontend/app/page.tsx
'use client';

import { useState, useEffect, useCallback } from 'react';
import HealthInputComponent from '../components/HealthInput';
import VisionInputComponent from '../components/VisionInput';
import CoreHUD from '../components/CoreHUD';
import CoreSlider from '../components/CoreSlider';
import { fetchSummary, SummaryData } from '../services/summary_get';
import SelfUpdateInput from '@/components/SelfUpdateInput';
import KakeiboInput from '@/components/KakeiboInput';
import AIChat from '@/components/AIChat';
import SyncController from '@/components/SyncController';
import AICalendar from '@/components/AICalendar';
import ThemeSelector from '../components/ThemeSelector';
import MagicConsole from '../components/MagicConsole';
import AuthModal from '../components/AuthModal';
import SpokeNav, { persistTheme, LifeOsTheme } from '../components/SpokeNav';

export default function Home() {
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [selectedPeriod, setSelectedPeriod] = useState<string>('all');
  const [theme, setTheme] = useState<LifeOsTheme>('universal');
  const [activeInputTab, setActiveInputTab] = useState<'study' | 'kakeibo' | 'health' | 'vision'>('study');
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [authChecked, setAuthChecked] = useState<boolean>(false);

  const refreshDashboard = useCallback(async (period: string = selectedPeriod) => {
    let savedBase = 0;
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('my_life_os_token');
      setIsLoggedIn(!!token);
      setAuthChecked(true);
      if (!token) return;
      const localBase = localStorage.getItem('my_life_os_base_defense');
      if (localBase && !isNaN(Number(localBase))) {
        savedBase = Number(localBase);
      }
    }
    try {
      const result = await fetchSummary(period, savedBase);
      if (result.unauthorized) {
        setIsLoggedIn(false);
        setSummary(null);
        return;
      }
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
    const validTheme: LifeOsTheme = savedTheme === 'laferrari' ? 'laferrari' : 'universal';
    setTheme(validTheme);
    document.documentElement.setAttribute('data-theme', validTheme);

    const token = localStorage.getItem('my_life_os_token');
    setIsLoggedIn(!!token);
    setAuthChecked(true);

    // PWA Service Worker の自律登録
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then((reg) => console.log('[PWA] ServiceWorker registered with scope:', reg.scope))
        .catch((err) => console.warn('[PWA] ServiceWorker registration failed:', err));
    }
  }, []);

  const handleThemeChange = (newTheme: string) => {
    const validTheme: LifeOsTheme = newTheme === 'laferrari' ? 'laferrari' : 'universal';
    setTheme(validTheme);
    persistTheme(validTheme);
  };

  const isLaferrari = theme === 'laferrari';

  // 案A (laferrari: ガンメタル #12141a) / 案C (universal: ダークスレート #141926)
  const getThemeBgClass = () => {
    if (isLaferrari) {
      return 'bg-[#12141a] text-[#f1f5f9] font-laferrari hud-grid-bg-red hud-scanlines';
    }
    return 'bg-[#141926] text-[#f1f5f9] font-universal hud-grid-bg hud-scanlines';
  };

  // パネル表面 + グラスモーフィズム + 上辺ハイライト
  const getHUDColorClass = () => {
    if (isLaferrari) {
      return 'bg-[#1b1f29]/90 backdrop-blur-md border border-red-500/35 border-t-red-400/50 text-[#f1f5f9] shadow-[0_10px_30px_rgba(0,0,0,0.45)] hud-chamfer';
    }
    return 'bg-[#1d2436]/90 backdrop-blur-md border border-cyan-500/30 border-t-white/15 text-[#f1f5f9] shadow-[0_10px_30px_rgba(0,0,0,0.38)] hud-chamfer';
  };

  const getCardStyle = () => {
    if (isLaferrari) {
      return 'bg-[#1b1f29]/88 backdrop-blur-md border border-red-500/30 border-t-red-400/50 text-[#f1f5f9] shadow-[0_8px_24px_rgba(0,0,0,0.42)] hud-chamfer';
    }
    return 'bg-[#1d2436]/88 backdrop-blur-md border border-cyan-500/25 border-t-white/15 text-[#f1f5f9] shadow-[0_8px_24px_rgba(0,0,0,0.35)] hud-chamfer';
  };

  const getInsetStyle = () => {
    return isLaferrari
      ? 'bg-[#0d0f14] border border-red-500/20'
      : 'bg-[#0f131d] border border-cyan-500/20';
  };

  const isBrainBuffActive = summary?.brain_buff ?? false;

  if (!authChecked) {
    return (
      <div
        suppressHydrationWarning
        data-theme={theme}
        className={`min-h-screen flex flex-col items-center justify-center ${getThemeBgClass()}`}
      >
        <div className="text-xs font-mono tracking-[0.25em] text-cyan-400/80 uppercase animate-pulse">
          INITIALIZING SYSTEM...
        </div>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div
        suppressHydrationWarning
        data-theme={theme}
        className={`min-h-screen transition-colors duration-500 p-8 pb-20 ${getThemeBgClass()} flex flex-col items-center justify-center relative overflow-hidden`}
      >
        <div className="z-10 flex flex-col items-center gap-6">
          <div className="text-center">
            <h1 className="text-3xl font-black tracking-wider uppercase mb-1 text-[#f1f5f9]">
              AI Life-OS
            </h1>
            <p className="text-[10px] font-mono tracking-[0.25em] text-[#9ca3af] uppercase">
              Secure Gateway // {isLaferrari ? 'LAFERRARI CARBON' : 'UNIVERSAL SLATE'}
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
      data-theme={theme}
      className={`min-h-screen lg:h-screen lg:overflow-hidden flex flex-col ${getThemeBgClass()} relative`}
    >
      {/* 脳バフ発動中のオーラ演出背景エフェクト */}
      {isBrainBuffActive && (
        <div className="absolute inset-0 bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-red-500/10 pointer-events-none animate-pulse z-0 shadow-[inset_0_0_100px_rgba(245,158,11,0.2)]" />
      )}

      {/* 共通トップナビゲーション (全スポーク00〜05) */}
      <SpokeNav
        theme={theme}
        onThemeChange={handleThemeChange}
        rightSlot={
          <div className="flex items-center gap-2 text-[10px] font-mono tracking-widest">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 hud-chamfer-sm bg-emerald-500/10 border border-emerald-400/30 text-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              SYS ONLINE
            </span>
          </div>
        }
      />

      {/* コックピット・コントロールバー（高さ固定 shrink-0） */}
      <header
        className={`shrink-0 w-full px-3 sm:px-4 py-1.5 flex flex-wrap justify-between items-center gap-2 border-b z-10 backdrop-blur-sm ${
          isLaferrari
            ? 'bg-[#12141a]/80 border-red-500/20'
            : 'bg-[#141926]/80 border-cyan-500/20'
        }`}
      >
        <div className="flex items-center gap-2">
          <span
            className={`text-[10px] font-mono font-bold px-2 py-0.5 hud-chamfer-sm border ${
              isLaferrari
                ? 'bg-red-500/15 border-red-400/40 text-amber-300'
                : 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'
            }`}
          >
            00
          </span>
          <h1 className="text-xs sm:text-sm font-black tracking-wider uppercase text-[#cbd5e1]">
            COCKPIT //{' '}
            <span className={isLaferrari ? 'text-red-400' : 'text-cyan-400'}>
              {isLaferrari ? 'LAFERRARI CYBERPUNK' : 'UNIVERSAL MODE'}
            </span>
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <AuthModal theme={theme} onAuthChange={() => refreshDashboard()} />
          <ThemeSelector currentTheme={theme} onThemeChange={handleThemeChange} />
        </div>
      </header>

      {/* メインの3カラム領域（残りの高さを使い切る flex-1 min-h-0） */}
      <div className="flex-1 min-h-0 w-full p-2 sm:p-3 overflow-y-auto lg:overflow-hidden relative z-10">
        <div className="flex flex-col lg:grid lg:grid-cols-3 gap-3 items-stretch lg:h-full lg:max-h-full pb-16 lg:pb-0">

          {/* ==================== 📱スマホ順位1位: 左カラム（入力・目標・直近のアクション） ==================== */}
          <div className="flex flex-col gap-2.5 min-h-0 lg:h-full lg:overflow-y-auto pr-0.5 scrollbar-thin">

            {/* 表示期間切り替え */}
            <div className={`p-2.5 ${getCardStyle()} flex justify-between items-center gap-3 shrink-0`}>
              <span className="text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider pl-1">
                表示期間
              </span>
              <div className={`flex p-0.5 hud-chamfer-sm shadow-inner select-none ${getInsetStyle()}`}>
                {[
                  { id: 'all', label: '全期間' },
                  { id: 'year', label: '今年' },
                  { id: 'month', label: '今月' },
                  { id: 'week', label: '今週' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setSelectedPeriod(tab.id)}
                    className={`px-3 py-1 hud-chamfer-sm text-[10px] font-bold transition-all duration-200 cursor-pointer ${
                      selectedPeriod === tab.id
                        ? isLaferrari
                          ? 'bg-red-600/90 text-[#f1f5f9] shadow-[0_0_12px_rgba(239,68,68,0.45)]'
                          : 'bg-cyan-600/90 text-[#f1f5f9] shadow-[0_0_12px_rgba(34,211,238,0.4)]'
                        : 'text-[#9ca3af] hover:text-[#f1f5f9] hover:bg-white/5'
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

            {/* 進捗バー ＆ 今日一番重要なタスク ＆ Not To Do List (CoreHUD) */}
            <div className="shrink-0">
              <CoreHUD
                remainingDays={summary?.remaining_days ?? null}
                mission={summary?.the_one_thing || "目標を入力してください"}
                progress={summary?.progress ?? 0}
                notToDoList={[]}
                timeColorClass={getHUDColorClass()}
                targetDate={summary?.latest_vision?.target_date || summary?.latest_vision?.targetDate}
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
            <div className={`p-3.5 ${getCardStyle()} shrink-0`}>
              <div className="flex items-center justify-between mb-2 select-none">
                <h3 className="text-left text-[10px] font-bold tracking-widest text-cyan-400 uppercase">
                  お知らせ・ステータス
                </h3>
                <span className="text-[9px] font-mono text-[#9ca3af]">TELEMETRY</span>
              </div>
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
                username={summary?.username}
                brainBuff={summary?.brain_buff}
                debugAlert={summary?.debug_alert}
                kakeiboStatus={summary?.kakeibo_summary?.status}
                onCommitComplete={refreshDashboard}
              />
            </div>
          </div>

          {/* ==================== 📱スマホ順位3位: 右カラム（データ入力ハブ — AppLauncher撤去で縦スペース拡大） ==================== */}
          <div className="flex flex-col gap-2.5 min-h-0 lg:h-full lg:overflow-y-auto pr-0.5 scrollbar-thin">

            {/* 各種データ入力ハブ（右カラム全体を使用） */}
            <div className={`p-3.5 sm:p-4 ${getCardStyle()} flex-1 min-h-[460px] lg:h-full flex flex-col justify-between`}>
              <div className="shrink-0">
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-[10px] font-black tracking-widest uppercase text-cyan-400">
                    データ入力コンソール
                  </h3>
                  <span className="text-[9px] font-mono text-[#9ca3af] uppercase">INPUT HUB</span>
                </div>

                <div className={`flex p-1 hud-chamfer-sm gap-1 mb-3 select-none ${getInsetStyle()}`}>
                  {[
                    { id: 'study', label: '📈 PDCA' },
                    { id: 'kakeibo', label: '💰 家計簿' },
                    { id: 'health', label: '🌱 健康' },
                    { id: 'vision', label: '🔮 目標' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveInputTab(tab.id as 'study' | 'kakeibo' | 'health' | 'vision')}
                      className={`flex-1 py-2 min-h-[38px] hud-chamfer-sm text-xs font-bold transition-all active:scale-95 flex items-center justify-center cursor-pointer ${
                        activeInputTab === tab.id
                          ? isLaferrari
                            ? 'bg-red-600/90 text-[#f1f5f9] shadow-[0_0_12px_rgba(239,68,68,0.45)] border-t border-red-300/50'
                            : 'bg-cyan-600/90 text-[#f1f5f9] shadow-[0_0_12px_rgba(34,211,238,0.4)] border-t border-white/25'
                          : 'text-[#9ca3af] hover:text-[#f1f5f9] hover:bg-white/5'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 min-h-0 flex justify-center items-stretch">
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

          </div>

        </div>
      </div>
    </main>
  );
}
