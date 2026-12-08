export type DondoccaTheme = 'light' | 'dark';

const THEME_KEY = 'dondocca_theme';
const THEME_EVENT = 'dondocca:theme-change';

export function getTheme(): DondoccaTheme {
  if (typeof window === 'undefined') return 'light';
  return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
}

export function applyThemeToDom(theme: DondoccaTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dondoca-dark');
  } else {
    root.classList.remove('dondoca-dark');
  }
}

export function initTheme(): DondoccaTheme {
  const current = getTheme();
  applyThemeToDom(current);
  return current;
}

export function setTheme(theme: DondoccaTheme): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(THEME_KEY, theme);
  }
  applyThemeToDom(theme);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<DondoccaTheme>(THEME_EVENT, { detail: theme }));
  }
}

export function toggleTheme(): DondoccaTheme {
  const next: DondoccaTheme = getTheme() === 'dark' ? 'light' : 'dark';
  setTheme(next);
  return next;
}

export function subscribeTheme(callback: (theme: DondoccaTheme) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: Event) => {
    const custom = e as CustomEvent<DondoccaTheme>;
    callback(custom.detail || getTheme());
  };
  window.addEventListener(THEME_EVENT, handler);
  return () => window.removeEventListener(THEME_EVENT, handler);
}
