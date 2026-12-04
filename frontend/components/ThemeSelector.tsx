// frontend/components/ThemeSelector.tsx
'use client';

type ThemeSelectorProps = {
  currentTheme: string;
  onThemeChange: (theme: string) => void;
};

export default function ThemeSelector({ currentTheme, onThemeChange }: ThemeSelectorProps) {
  const themes = [
    { id: 'universal', name: 'UNIVERSAL', icon: '🔵' },
    { id: 'laferrari', name: 'LAFERRARI', icon: '🏎️' }
  ];

  const getActiveStyle = (id: string) => {
    if (id === 'universal') {
      return 'bg-cyan-600/90 text-[#f1f5f9] border border-cyan-400/50 shadow-[0_0_12px_rgba(34,211,238,0.35)]';
    }
    return 'bg-red-600/90 text-[#f1f5f9] border border-red-400/60 shadow-[0_0_14px_rgba(239,68,68,0.45)]';
  };

  return (
    <div className="flex bg-[var(--hud-input)] border border-white/10 border-t-white/15 hud-chamfer-sm p-0.5 shadow-md z-20 select-none items-center">
      <span className="text-[10px] font-mono font-bold text-[#9ca3af] uppercase tracking-widest px-2.5 hidden xl:inline">
        Theme:
      </span>
      <div className="flex gap-1">
        {themes.map((t) => (
          <button
            key={t.id}
            onClick={() => onThemeChange(t.id)}
            className={`px-3 py-1 hud-chamfer-sm text-[10px] sm:text-xs font-bold transition-all duration-200 flex items-center gap-1.5 cursor-pointer ${
              currentTheme === t.id
                ? getActiveStyle(t.id)
                : 'text-[#9ca3af] hover:text-[#f1f5f9] hover:bg-white/5 border border-transparent'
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
