'use client';

import Link from 'next/link';

type AppLauncherProps = {
  theme?: string;
};

export default function AppLauncher({ theme = 'cyberpunk' }: AppLauncherProps) {
  const apps = [
    { name: 'Routine Calendar', url: '/calendar', icon: '📅' },
    { name: 'Think Tank (思考)', url: '/thought', icon: '🧠' },
    { name: 'Kakeibo (家計簿)', url: '/kakeibo', icon: '💰' },
    { name: 'Study Log (自己投資)', url: '/self-investment', icon: '📚' },
    { name: 'Health Status (健康)', url: '/health', icon: '💪' },
  ];

  const getThemeStyles = () => {
    if (theme === 'zen') {
      return {
        card: 'p-6 border border-gray-200 rounded-lg shadow-sm w-full bg-white text-gray-800 font-sans',
        title: 'text-sm font-bold mb-4 text-center text-gray-400 tracking-wider uppercase',
        item: 'flex flex-col items-center justify-center p-3 bg-gray-50 hover:bg-gray-100 border border-gray-100 rounded-md transition-all active:scale-95 text-gray-700 font-semibold',
      };
    } else if (theme === 'universal') {
      return {
        card: 'p-6 border-2 border-blue-700/60 rounded-xl shadow-lg w-full bg-[#1e293b] text-white font-sans',
        title: 'text-xs font-black mb-4 text-center text-blue-400 tracking-widest uppercase border-b border-blue-900 pb-2',
        item: 'flex flex-col items-center justify-center p-3 bg-blue-950/30 hover:bg-blue-600 border border-blue-900/40 rounded-lg transition-all active:scale-95 text-slate-100 font-bold',
      };
    } else {
      // LAFERRARI CYBERPUNK
      return {
        card: 'p-6 border-2 border-red-600/40 rounded-none shadow-[0_0_15px_rgba(220,38,38,0.25)] w-full bg-[#0a0a0a] text-white font-mono',
        title: 'text-[10px] font-black mb-4 text-center text-red-500 tracking-[0.2em] uppercase border-b border-red-900/40 pb-2',
        item: 'flex flex-col items-center justify-center p-3 bg-red-950/10 hover:bg-red-950/30 border border-red-950/40 rounded-none transition-all active:scale-95 text-red-400',
      };
    }
  };

  const styles = getThemeStyles();

  return (
    <div className={styles.card}>
      <h2 className={styles.title}>App Launcher</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {apps.map((app) => (
          <Link
            key={app.name}
            href={app.url}
            className={styles.item}
          >
            <span className="text-2xl mb-1.5">{app.icon}</span>
            <span className="text-[10px] text-center">{app.name}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}