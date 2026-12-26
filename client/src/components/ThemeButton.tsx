import { NEXT_THEME, setTheme, THEME_LABELS, useTheme, type Theme } from '../lib/theme';
import { IconButton } from './Button';
import type { IconName } from './Icons';
import { useToast } from './toastContext';

export const THEME_ICONS: Record<Theme, IconName> = { system: 'auto', light: 'sun', dark: 'moon' };

export function ThemeButton() {
  const theme = useTheme();
  const showToast = useToast();

  function next() {
    setTheme(NEXT_THEME[theme]);
    showToast({ message: `Darstellung: ${THEME_LABELS[NEXT_THEME[theme]]}` });
  }

  return (
    <IconButton
      icon={THEME_ICONS[theme]}
      label={`Darstellung: ${THEME_LABELS[theme]}, wechseln`}
      onClick={next}
    />
  );
}
