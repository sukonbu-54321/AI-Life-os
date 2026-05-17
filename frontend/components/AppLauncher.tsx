'use client';

// 【拡張性(Scalability)】既存システムへのハブ（ポータル）として機能。
// 将来的な新機能も外部ツール連携から始められる柔軟性を確保。
export default function AppLauncher() {
  // 既存の個人開発アプリや、よく使うツールのリンク集
  const apps = [
    { name: 'Routine Calendar', url: 'https://routine-calendar-21b44.web.app/', icon: '📅' },
    { name: 'Think Tank', url: 'https://thinktank-54321.web.app/', icon: '🧠' },
    { name: 'Kakeibo (Assets)', url: 'https://sukonbu-kakeibo.web.app/', icon: '💰' },
    { name: 'study-log', url: 'https://studyquest-54321.web.app/', icon: '📚' },
    { name: 'GitHub (Progress)', url: 'https://github.com/sukonbu-54321', icon: '🚀' },
  ];

  return (
    <div className="p-4 border rounded-lg shadow-md w-full max-w-md bg-white text-black">
      <h2 className="text-xl font-bold mb-4 text-center">App Launcher</h2>
      <div className="grid grid-cols-2 gap-4">
        {apps.map((app) => (
          <a
            key={app.name}
            href={app.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center justify-center p-4 bg-gray-50 rounded-xl hover:bg-blue-50 hover:border-blue-200 border transition-all"
          >
            <span className="text-3xl mb-2">{app.icon}</span>
            <span className="text-sm font-bold text-gray-700">{app.name}</span>
          </a>
        ))}
      </div>
    </div>
  );
}