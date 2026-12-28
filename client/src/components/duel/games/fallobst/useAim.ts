/* Zielen mit Finger, Maus und Tastatur. */
import { useRef, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { aimByKey, aimFromDrag, describeAim, fullDrag } from './aim';
import { worldX, type Camera } from './camera';
import type { Party } from './party';

/** Bis hierher (cm) darf ein Zug beginnen: die linke Hälfte des Spielfelds. */
const DRAG_UNTIL = 85;
/** Vorgabe für die Tastatur. */
const FIRST = { angle: 350, power: 70 };

export function useAim(
  party: Party | null,
  camera: RefObject<Camera | null>,
  say: (text: string) => void,
) {
  const drag = useRef<{ id: number; x: number; y: number; full: number } | null>(null);
  const kept = useRef(FIRST);

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    const view = camera.current;
    // Nur der erste Finger zielt.
    if (!party || !view || event.button > 0 || drag.current) return;
    const left = event.clientX - event.currentTarget.getBoundingClientRect().left;
    // Nach Maus oder Finger kein Fokusrahmen um die ganze Bühne (bis zur nächsten Taste).
    event.currentTarget.dataset.zeiger = '';
    if (worldX(view, left) > DRAG_UNTIL) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const full = fullDrag(view.width, left);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, full };
    party.setAim(null);
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const start = drag.current;
    if (!party || start?.id !== event.pointerId) return;
    // Am Schirm wächst y nach unten, auf dem Tisch nach oben.
    party.setAim(aimFromDrag(event.clientX - start.x, start.y - event.clientY, start.full));
  }

  function release(event: PointerEvent<HTMLElement>, shoot: boolean) {
    const start = drag.current;
    if (!party || start?.id !== event.pointerId) return;
    drag.current = null;
    // Ohne genug Zug gibt es nichts zu schießen (party.aim ist dann null).
    if (shoot) party.fire();
    else party.setAim(null);
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    delete event.currentTarget.dataset.zeiger;
    if (!party) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      // Gedrückt halten verschießt nicht den ganzen Vorrat.
      if (event.repeat) return;
      if (!party.aim) party.setAim(kept.current);
      party.fire();
      return;
    }
    const next = aimByKey(party.aim ?? kept.current, event.key);
    if (!next) return;
    event.preventDefault();
    kept.current = next;
    party.setAim(next);
    say(describeAim(next));
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: (event: PointerEvent<HTMLElement>) => release(event, true),
    onPointerCancel: (event: PointerEvent<HTMLElement>) => release(event, false),
    onKeyDown,
    onBlur: () => party?.setAim(null),
  };
}
