import { Moon, Sun } from 'lucide-react';

export type ThemeMode = 'light' | 'dark';

interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: () => void;
  variant?: 'default' | 'glass';
}

export function ThemeToggle({ theme, onToggle, variant = 'default' }: ThemeToggleProps) {
  const isDark = theme === 'dark';

  if (variant === 'glass') {
    return (
      <button
        type="button"
        onClick={onToggle}
        title={isDark ? 'Ganti ke mode Terang' : 'Ganti ke mode Gelap'}
        aria-label={isDark ? 'Ganti ke mode Terang' : 'Ganti ke mode Gelap'}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {isDark ? (
          <>
            <Sun className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">Terang</span>
          </>
        ) : (
          <>
            <Moon className="w-3.5 h-3.5 text-sky-200" />
            <span className="hidden sm:inline">Gelap</span>
          </>
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      title={isDark ? 'Ganti ke mode Terang' : 'Ganti ke mode Gelap'}
      aria-label={isDark ? 'Ganti ke mode Terang' : 'Ganti ke mode Gelap'}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        isDark
          ? 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-slate-600'
          : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
      }`}
    >
      {isDark ? (
        <>
          <Sun className="w-3.5 h-3.5 text-amber-300" />
          <span className="hidden sm:inline">Terang</span>
        </>
      ) : (
        <>
          <Moon className="w-3.5 h-3.5 text-indigo-600" />
          <span className="hidden sm:inline">Gelap</span>
        </>
      )}
    </button>
  );
}
