import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DondoccaTheme, getTheme, subscribeTheme, toggleTheme } from '../lib/theme';

interface ThemeToggleButtonProps {
  variant?: 'default' | 'overlay' | 'darkHeader';
  showLabel?: boolean;
}

export function ThemeToggleButton({
  variant = 'default',
  showLabel = false
}: ThemeToggleButtonProps) {
  const [theme, setThemeState] = useState<DondoccaTheme>(() => getTheme());

  useEffect(() => {
    return subscribeTheme(setThemeState);
  }, []);

  const isDark = theme === 'dark';

  const variantClasses =
    variant === 'overlay'
      ? 'rounded-full bg-black/35 p-2 text-white backdrop-blur-sm hover:bg-black/50'
      : variant === 'darkHeader'
        ? 'inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 p-2 text-xs font-semibold text-white hover:bg-white/20'
        : 'inline-flex items-center gap-1 rounded-lg border border-[#EAE2DA] bg-white p-2 text-xs font-semibold text-[#635652] hover:bg-[#FAF7F4] hover:text-[#1F1918]';

  return (
    <button
      type="button"
      onClick={() => setThemeState(toggleTheme())}
      aria-label={isDark ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
      title={isDark ? 'Modo Claro' : 'Modo Escuro'}
      className={variantClasses}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-[#FBBF24]" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
      {showLabel && <span className="hidden sm:inline">{isDark ? 'Claro' : 'Escuro'}</span>}
    </button>
  );
}
