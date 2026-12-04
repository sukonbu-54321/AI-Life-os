'use client';

import { useState, useEffect, useCallback, ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export type LifeOsTheme = 'universal' | 'laferrari';

export interface SpokeItem {
  code: string;
  label: string;
  subLabel: string;
  href: string;
  icon: string;
}

export const SPOKE_ITEMS: SpokeItem[] = [
  { code: '00', label: 'ダッシュボード', subLabel: 'CORE', href: '/', icon: '🎛️' },
  { code: '01', label: 'カレンダー', subLabel: 'CALENDAR', href: '/calendar', icon: '📅' },
  { code: '02', label: '思考・AI相談', subLabel: 'THINK', href: '/thought', icon: '🧠' },
  { code: '03', label: '家計簿', subLabel: 'KAKEIBO', href: '/kakeibo', icon: '💰' },
  { code: '04', label: '学習・PDCA', subLabel: 'STUDY', href: '/self-investment', icon: '📚' },
  { code: '05', label: '健康管理', subLabel: 'HEALTH', href: '/health', icon: '💪' },
];

export const THEME_STORAGE_KEY = 'my_life_os_theme';
export const THEME_CHANGE_EVENT = 'my-life-os-theme-change';

export function readStoredTheme(): LifeOsTheme {
  if (typeof window === 'undefined') return 'universal';
  return localStorage.getItem(THEME_STORAGE_KEY) === 'laferrari' ? 'laferrari' : 'universal';
}

export function persistTheme(nextTheme: LifeOsTheme) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
  document.documentElement.setAttribute('data-theme', nextTheme);
  window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: nextTheme }));
}

export function useLifeOsTheme(externalTheme?: string): [LifeOsTheme, (next: LifeOsTheme) => void] {
  const [internalTheme, setInternalTheme] = useState<LifeOsTheme>('universal');

  useEffect(() => {
    const sync = () => {
      const current = readStoredTheme();
      setInternalTheme(current);
      document.documentElement.setAttribute('data-theme', current);
    };

    sync();

    const handleCustom = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      const valid: LifeOsTheme = detail === 'laferrari' ? 'laferrari' : 'universal';
      setInternalTheme(valid);
      document.documentElement.setAttribute('data-theme', valid);
    };

    window.addEventListener(THEME_CHANGE_EVENT, handleCustom);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, handleCustom);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const resolvedTheme: LifeOsTheme =
    externalTheme === 'laferrari'
      ? 'laferrari'
      : externalTheme === 'universal'
      ? 'universal'
      : internalTheme;

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', resolvedTheme);
    }
  }, [resolvedTheme]);

  const updateTheme = useCallback((next: LifeOsTheme) => {
    setInternalTheme(next);
    persistTheme(next);
  }, []);

  return [resolvedTheme, updateTheme];
}

interface SpokeNavProps {
  theme?: string;
  onThemeChange?: (theme: LifeOsTheme) => void;
  rightSlot?: ReactNode;
}

export default function SpokeNav({ theme, onThemeChange, rightSlot }: SpokeNavProps) {
  const pathname = usePathname() || '/';
  const [resolvedTheme, setResolvedTheme] = useLifeOsTheme(theme);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const isLaferrari = resolvedTheme === 'laferrari';

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const activeSpoke = SPOKE_ITEMS.find((item) => isActive(item.href)) || SPOKE_ITEMS[0];

  const handleThemeToggle = (next: LifeOsTheme) => {
    setResolvedTheme(next);
    if (onThemeChange) {
      onThemeChange(next);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const navBgClass = isLaferrari
    ? 'bg-[#1b1f29]/90 border-b border-red-500/30 border-t border-t-red-400/50 shadow-[0_6px_24px_rgba(0,0,0,0.45)]'
    : 'bg-[#1d2436]/90 border-b border-cyan-500/25 border-t border-t-white/15 shadow-[0_6px_24px_rgba(0,0,0,0.35)]';

  const dropdownBgClass = isLaferrari
    ? 'bg-[#12141a]/95 border-b border-red-500/35'
    : 'bg-[#141926]/95 border-b border-cyan-500/30';

  return (
    <nav
      aria-label="スポーク共通ナビゲーション"
      className={`shrink-0 sticky top-0 z-30 w-full backdrop-blur-md ${navBgClass} ${
        isLaferrari ? 'font-laferrari' : 'font-universal'
      }`}
    >
      <div className="w-full px-3 sm:px-4 h-14 flex items-center justify-between gap-2">
        {/* 左: ブランドロゴ & アクティブインジケーター */}
        <div className="flex items-center gap-2.5 shrink-0 min-w-0">
          <Link
            href="/"
            className="flex items-center gap-2 group shrink-0"
            onClick={() => setIsMenuOpen(false)}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isLaferrari
                  ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.9)] animate-pulse'
                  : 'bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.9)] animate-pulse'
              }`}
            />
            <span className="text-sm sm:text-base font-black tracking-wider uppercase text-[#f1f5f9] group-hover:text-cyan-300 transition-colors">
              AI Life-OS
            </span>
          </Link>

          {/* スマホ時のみ現在スポークの番号バッジを表示 */}
          <span
            className={`lg:hidden inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-mono font-bold hud-chamfer-sm border ${
              isLaferrari
                ? 'bg-[#0d0f14] border-red-500/40 text-amber-400'
                : 'bg-[#0f131d] border-cyan-500/35 text-cyan-300'
            }`}
          >
            <span>{activeSpoke.code}</span>
            <span className="text-[#cbd5e1] font-sans truncate max-w-[110px]">
              {activeSpoke.label}
            </span>
          </span>
        </div>

        {/* 中央: PC (lg以上) 全スポーク横一列ナビゲーション */}
        <div className="hidden lg:flex items-center gap-1.5 xl:gap-2 flex-1 justify-center min-w-0">
          {SPOKE_ITEMS.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.code}
                href={item.href}
                className={`relative px-2.5 xl:px-3.5 py-2 hud-chamfer-sm transition-all duration-200 flex items-center gap-1.5 text-xs font-bold whitespace-nowrap group border ${
                  active
                    ? isLaferrari
                      ? 'bg-[#0d0f14]/90 border-red-500/55 border-t-red-400/70 text-[#f1f5f9] shadow-[0_0_16px_rgba(239,68,68,0.22)]'
                      : 'bg-[#0f131d]/90 border-cyan-400/55 border-t-white/25 text-[#f1f5f9] shadow-[0_0_16px_rgba(34,211,238,0.2)]'
                    : isLaferrari
                    ? 'bg-transparent border-transparent text-[#cbd5e1] hover:text-[#f1f5f9] hover:bg-[#0d0f14]/60 hover:border-red-500/25'
                    : 'bg-transparent border-transparent text-[#cbd5e1] hover:text-[#f1f5f9] hover:bg-[#0f131d]/60 hover:border-cyan-500/25'
                }`}
              >
                <span
                  className={`font-mono text-[10px] tracking-widest ${
                    active
                      ? isLaferrari
                        ? 'text-amber-400 font-black'
                        : 'text-cyan-400 font-black'
                      : 'text-[#9ca3af] group-hover:text-[#cbd5e1]'
                  }`}
                >
                  {item.code}
                </span>
                <span className="text-sm leading-none">{item.icon}</span>
                <span>{item.label}</span>

                {/* アクティブ時の下部発光インジケーター */}
                {active && (
                  <span
                    className={`absolute left-2 right-2 bottom-0 h-[2px] rounded-full ${
                      isLaferrari
                        ? 'bg-gradient-to-r from-red-500 via-amber-400 to-red-500 shadow-[0_0_10px_rgba(239,68,68,0.95)]'
                        : 'bg-gradient-to-r from-cyan-400 via-emerald-400 to-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.95)]'
                    }`}
                  />
                )}
              </Link>
            );
          })}
        </div>

        {/* 右: PC用スロット or コンパクトテーマ切替 & スマホ用ハンバーガーメニュー */}
        <div className="flex items-center gap-2 shrink-0">
          {/* PC表示時の右スロット */}
          <div className="hidden lg:flex items-center gap-2">
            {rightSlot ? (
              rightSlot
            ) : (
              <div
                className={`flex items-center p-0.5 hud-chamfer-sm border ${
                  isLaferrari
                    ? 'bg-[#0d0f14] border-red-500/30'
                    : 'bg-[#0f131d] border-cyan-500/30'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleThemeToggle('universal')}
                  className={`px-2.5 py-1 text-[10px] font-bold hud-chamfer-sm transition-all cursor-pointer ${
                    !isLaferrari
                      ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-400/50 shadow-[0_0_10px_rgba(34,211,238,0.25)]'
                      : 'text-[#9ca3af] hover:text-[#f1f5f9]'
                  }`}
                  title="UNIVERSAL (スレート × シアン)"
                >
                  🔵 UNI
                </button>
                <button
                  type="button"
                  onClick={() => handleThemeToggle('laferrari')}
                  className={`px-2.5 py-1 text-[10px] font-bold hud-chamfer-sm transition-all cursor-pointer ${
                    isLaferrari
                      ? 'bg-red-600/30 text-red-300 border border-red-400/60 shadow-[0_0_10px_rgba(239,68,68,0.3)]'
                      : 'text-[#9ca3af] hover:text-[#f1f5f9]'
                  }`}
                  title="LAFERRARI (ガンメタル × クリムゾン)"
                >
                  🏎️ LF
                </button>
              </div>
            )}
          </div>

          {/* スマホ (lg未満) 右上ハンバーガーメニューボタン */}
          <button
            type="button"
            onClick={() => setIsMenuOpen((prev) => !prev)}
            aria-expanded={isMenuOpen}
            aria-label={isMenuOpen ? 'メニューを閉じる' : 'メニューを開く'}
            className={`lg:hidden flex items-center justify-center w-11 h-11 hud-chamfer-sm border transition-all active:scale-95 cursor-pointer ${
              isMenuOpen
                ? isLaferrari
                  ? 'bg-red-600/25 border-red-400/70 text-[#f1f5f9] shadow-[0_0_12px_rgba(239,68,68,0.35)]'
                  : 'bg-cyan-500/25 border-cyan-400/70 text-[#f1f5f9] shadow-[0_0_12px_rgba(34,211,238,0.35)]'
                : isLaferrari
                ? 'bg-[#0d0f14] border-red-500/35 text-[#cbd5e1] hover:text-[#f1f5f9] hover:border-red-400/60'
                : 'bg-[#0f131d] border-cyan-500/35 text-[#cbd5e1] hover:text-[#f1f5f9] hover:border-cyan-400/60'
            }`}
          >
            {isMenuOpen ? (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* スマホ (lg未満) 縦一列・余白広め (min-h-[54px], gap-2.5) ドロップダウン */}
      {isMenuOpen && (
        <div className={`lg:hidden backdrop-blur-xl px-3.5 py-3.5 shadow-2xl ${dropdownBgClass}`}>
          <div className="flex flex-col gap-2.5">
            {SPOKE_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.code}
                  href={item.href}
                  onClick={() => setIsMenuOpen(false)}
                  className={`relative min-h-[54px] px-4 py-3 hud-chamfer-sm border flex items-center justify-between transition-all active:scale-[0.99] ${
                    active
                      ? isLaferrari
                        ? 'bg-[#1b1f29]/95 border-red-500/60 border-t-red-400/70 text-[#f1f5f9] shadow-[0_0_16px_rgba(239,68,68,0.22)]'
                        : 'bg-[#1d2436]/95 border-cyan-400/60 border-t-white/25 text-[#f1f5f9] shadow-[0_0_16px_rgba(34,211,238,0.22)]'
                      : isLaferrari
                      ? 'bg-[#1b1f29]/65 border-white/10 border-t-white/15 text-[#cbd5e1] hover:bg-[#1b1f29] hover:border-red-500/35 hover:text-[#f1f5f9]'
                      : 'bg-[#1d2436]/65 border-white/10 border-t-white/15 text-[#cbd5e1] hover:bg-[#1d2436] hover:border-cyan-500/35 hover:text-[#f1f5f9]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`font-mono text-xs font-black tracking-widest px-2 py-0.5 hud-chamfer-sm ${
                        active
                          ? isLaferrari
                            ? 'bg-red-500/20 text-amber-400 border border-red-400/40'
                            : 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                          : isLaferrari
                          ? 'bg-[#0d0f14] text-[#9ca3af] border border-white/10'
                          : 'bg-[#0f131d] text-[#9ca3af] border border-white/10'
                      }`}
                    >
                      {item.code}
                    </span>
                    <span className="text-lg leading-none">{item.icon}</span>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-bold truncate">{item.label}</span>
                      <span className="text-[10px] font-mono tracking-widest text-[#9ca3af]">
                        {item.subLabel}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`text-xs font-mono font-bold ${
                      active
                        ? isLaferrari
                          ? 'text-red-400'
                          : 'text-cyan-400'
                        : 'text-[#9ca3af]'
                    }`}
                  >
                    {active ? 'ACTIVE' : '→'}
                  </span>

                  {/* モバイルアクティブ時の下部発光バー */}
                  {active && (
                    <span
                      className={`absolute left-3 right-3 bottom-0 h-[2px] rounded-full ${
                        isLaferrari
                          ? 'bg-gradient-to-r from-red-500 via-amber-400 to-red-500 shadow-[0_0_10px_rgba(239,68,68,0.95)]'
                          : 'bg-gradient-to-r from-cyan-400 via-emerald-400 to-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.95)]'
                      }`}
                    />
                  )}
                </Link>
              );
            })}
          </div>

          {/* モバイルメニュー下部: スロットまたはテーマ切替 */}
          <div className="mt-3.5 pt-3.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
            {rightSlot ? (
              <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
                {rightSlot}
              </div>
            ) : (
              <div className="w-full flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#9ca3af]">
                  HUD THEME
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleThemeToggle('universal')}
                    className={`px-3 py-2 min-h-[40px] text-xs font-bold hud-chamfer-sm border transition-all ${
                      !isLaferrari
                        ? 'bg-cyan-500/25 border-cyan-400/60 text-cyan-200'
                        : 'bg-[#0f131d] border-white/10 text-[#9ca3af]'
                    }`}
                  >
                    🔵 UNIVERSAL
                  </button>
                  <button
                    type="button"
                    onClick={() => handleThemeToggle('laferrari')}
                    className={`px-3 py-2 min-h-[40px] text-xs font-bold hud-chamfer-sm border transition-all ${
                      isLaferrari
                        ? 'bg-red-600/30 border-red-400/60 text-red-200'
                        : 'bg-[#0d0f14] border-white/10 text-[#9ca3af]'
                    }`}
                  >
                    🏎️ LAFERRARI
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
