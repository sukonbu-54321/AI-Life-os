'use client';

import Link from 'next/link';

type AppLauncherProps = {
  theme?: string;
};

export default function AppLauncher({ theme = 'cyberpunk' }: AppLauncherProps) {
  const apps = [
    { name: 'カレンダー', url: '/calendar', icon: '📅' },
    { name: '思考・AI相談', url: '/thought', icon: '🧠' },
    { name: '家計簿', url: '/kakeibo', icon: '💰' },
    { name: '学習・PDCA', url: '/self-investment', icon: '📚' },
    { name: '健康管理', url: '/health', icon: '💪' },
  ];

  const getThemeStyles = () => {
    if (theme === 'laferrari') {
      return {
        card: 'p-5 border-2 border-red-600/40 rounded-xl shadow-[0_0_15px_rgba(220,38,38,0.25)] w-full bg-[#0a0a0a] text-white font-mono',
        title: 'text-[10px] font-black mb-3 text-center text-red-500 tracking-[0.2em] uppercase border-b border-red-900/40 pb-2',
        item: 'flex flex-col items-center justify-center p-2.5 bg-red-950/10 hover:bg-red-950/30 border border-red-950/40 rounded-lg transition-all active:scale-95 text-red-400',
      };
    } else {
      // universal / default
      return {
        card: 'p-5 border-2 border-blue-700/60 rounded-xl shadow-lg w-full bg-[#1e293b] text-white font-sans',
        title: 'text-xs font-bold mb-3 text-center text-blue-400 tracking-wider uppercase border-b border-blue-900 pb-2',
        item: 'flex flex-col items-center justify-center p-2.5 bg-blue-950/30 hover:bg-blue-600/40 border border-blue-900/40 rounded-lg transition-all active:scale-95 text-slate-100 font-bold',
      };
    }
  };

  const styles = getThemeStyles();

  return (
    <div className={styles.card}>
      <h2 className={styles.title}>アプリ一覧 (App Launcher)</h2>
      <div className="grid grid-cols-2 gap-2 pt-1">
        {apps.map((app, index) => {
          const isLastSingle = index === apps.length - 1 && apps.length % 2 !== 0;
          return (
            <Link
              key={app.name}
              href={app.url}
              className={`${styles.item} ${isLastSingle ? 'col-span-2 flex-row gap-2.5 py-2' : ''}`}
            >
              <span className="text-lg">{app.icon}</span>
              <span className="text-xs font-medium">{app.name}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}