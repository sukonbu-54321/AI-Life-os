// frontend/components/ThemeSelector.tsx
'use client';

type ThemeSelectorProps = {
  currentTheme: string;
  onThemeChange: (theme: string) => void;
};

export default function ThemeSelector({ currentTheme, onThemeChange }: ThemeSelectorProps) {
  const themes = [
    { id: 'zen', name: 'SIMPLE', icon: '🧘' },
    { id: 'universal', name: 'UNIVERSAL', icon: '🔵' },
    { id: 'laferrari', name: 'LAFERRARI CYBERPUNK', icon: '🏎️' }
  ];

  const getActiveStyle = (id: string) => {
    if (id === 'zen') return 'bg-gray-300 text-gray-900 shadow-sm';
    if (id === 'universal') return 'bg-blue-600 text-white shadow-md';
    return 'bg-red-600 text-white shadow-lg shadow-red-600/40 animate-pulse';
  };

  return (
    <div className="flex bg-black bg-opacity-40 border border-gray-800 rounded-full p-1 shadow-md z-20 select-none items-center">
      <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest px-3 hidden md:inline">Theme Mode:</span>
      <div className="flex gap-1">
        {themes.map((t) => (
          <button
            key={t.id}
            onClick={() => onThemeChange(t.id)}
            className={`px-3.5 py-1.5 rounded-full text-[10px] sm:text-xs font-bold transition-all duration-300 flex items-center gap-1.5 ${
              currentTheme === t.id
                ? getActiveStyle(t.id)
                : 'text-gray-400 hover:text-white hover:bg-white/5'
            }`}
            title={t.name}
          >
            <span>{t.icon}</span>
            <span className="hidden sm:inline">{t.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
