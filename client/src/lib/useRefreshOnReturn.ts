/* Die App bleibt oft lange offen: Bei der Rückkehr zum Fenster still nachladen. */
import { useEffect, useRef } from 'react';

/** „visibilitychange“ und „focus“ kommen meist zusammen, und Fensterwechsel sind häufig. */
export const RETURN_GAP_MS = 5000;

/** `refresh` muss stabil sein (useCallback). */
export function useRefreshOnReturn(refresh: () => void): void {
  const last = useRef<number | null>(null);
  useEffect(() => {
    // Beim Anzeigen wurde gerade erst geladen.
    last.current ??= Date.now();
    const onReturn = () => {
      if (document.visibilityState === 'hidden' || Date.now() - last.current! < RETURN_GAP_MS) return;
      last.current = Date.now();
      refresh();
    };
    window.addEventListener('focus', onReturn);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      window.removeEventListener('focus', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
    };
  }, [refresh]);
}
