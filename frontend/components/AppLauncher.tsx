'use client';

import Link from 'next/link';

// 【拡張性(Scalability)】5大コアモジュールへのハブ（ポータル）として機能。
export default function AppLauncher() {
  const apps = [
    { name: 'Routine Calendar', url: '/calendar', icon: '📅' },
    { name: 'Think Tank (思考)', url: '/thought', icon: '🧠' },
    { name: 'Kakeibo (家計簿)', url: '/kakeibo', icon: '💰' },
    { name: 'Study Log (自己投資)', url: '/self-investment', icon: '📚' },
    { name: 'Health Status (健康)', url: '/health', icon: '💪' },
  ];

  return (
    <div className="p-6 border border-gray-100 rounded-2xl shadow-xl w-full bg-white text-black backdrop-blur-md">
      <h2 className="text-xl font-extrabold mb-4 text-center text-gray-800 tracking-tight">App Launcher</h2>
      <div className="grid grid-cols-2 gap-4">
        {apps.map((app) => (
          <Link
            key={app.name}
            href={app.url}
            className="flex flex-col items-center justify-center p-4 bg-gray-50 rounded-xl hover:bg-gradient-to-br hover:from-blue-50 hover:to-indigo-50 hover:border-blue-300 border border-gray-100 transition-all hover:scale-105 active:scale-95 shadow-sm"
          >
            <span className="text-3xl mb-2 filter drop-shadow-sm">{app.icon}</span>
            <span className="text-xs font-bold text-gray-700 text-center">{app.name}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}