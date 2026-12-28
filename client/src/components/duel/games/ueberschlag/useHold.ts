/* Halten mit Finger, Maus, Leertaste, Pfeil hoch oder Enter. */
import { useEffect, type KeyboardEvent, type PointerEvent } from 'react';
import type { Party } from './party';

const KEYS = new Set([' ', 'ArrowUp', 'Enter']);

export function useHold(party: Party | null) {
  useEffect(() => {
    if (!party) return;
    // Losgelassen wird überall, auch wenn der Fokus inzwischen woanders ist.
    const up = (event: globalThis.KeyboardEvent) => party.release(event.key);
    const leave = () => party.letGo();
    // Die Taste, die bei Ende noch gedrückt ist, löst nicht gleich „Zum Ergebnis“ aus.
    const repeated = (event: globalThis.KeyboardEvent) => {
      if (event.repeat && KEYS.has(event.key)) event.preventDefault();
    };
    window.addEventListener('keyup', up);
    window.addEventListener('blur', leave);
    window.addEventListener('keydown', repeated, true);
    return () => {
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', leave);
      window.removeEventListener('keydown', repeated, true);
    };
  }, [party]);

  const end = (event: PointerEvent) => party?.release(`zeiger${event.pointerId}`);

  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      // Nach Maus oder Finger kein Fokusrahmen um die ganze Bühne (bis zur nächsten Taste).
      event.currentTarget.dataset.zeiger = '';
      if (event.button > 0) return;
      // Auch außerhalb der Bühne losgelassen kommt an.
      event.currentTarget.setPointerCapture?.(event.pointerId);
      party?.press(`zeiger${event.pointerId}`);
    },
    onPointerUp: end,
    onPointerCancel: end,
    onLostPointerCapture: end,
    onKeyDown(event: KeyboardEvent<HTMLElement>) {
      delete event.currentTarget.dataset.zeiger;
      if (!KEYS.has(event.key)) return;
      event.preventDefault();
      if (!event.repeat) party?.press(event.key);
    },
    onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
    onBlur: () => party?.letGo(),
  };
}
