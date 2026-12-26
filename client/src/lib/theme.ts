import { useSyncExternalStore } from 'react';

export type Theme = 'system' | 'light' | 'dark';

export const THEME_LABELS: Record<Theme, string> = {
  system: 'System',
  light: 'Hell',
  dark: 'Dunkel',
};

const KEY = 'wg.theme';
const listeners = new Set<() => void>();

function readTheme(): Theme {
  try {
    const value = localStorage.getItem(KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

function apply(theme: Theme): void {
  if (theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

export function setTheme(theme: Theme): void {
  try {
    if (theme === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {
    // Ohne Speicher gilt die Wahl bis zum Neuladen.
  }
  apply(theme);
  listeners.forEach((listener) => listener());
}

/** Reihenfolge des Knopfes oben, wie im Prototyp. */
export const NEXT_THEME: Record<Theme, Theme> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
};

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, readTheme);
}
