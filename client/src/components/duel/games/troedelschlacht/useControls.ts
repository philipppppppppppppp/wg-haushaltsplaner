/*
 * Bedienen mit Finger, Maus und Tastatur: Karte antippen und dann das Feld, oder die Karte aufs
 * Feld ziehen. 1 bis 3 wählt, Pfeile bewegen die Zielmarke, Enter setzt.
 */
import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { UNIT, WIDTH } from 'spiele/troedelschlacht';
import type { Point } from './aim';
import type { Party } from './party';

/** Ab so vielen Bildpunkten ist es Ziehen. */
const DRAG = 8;
/** So weit über dem Finger steht die gezogene Figur. */
export const ABOVE = 56;

const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};
/** Hier steht die Zielmarke anfangs: vor der linken Brücke. */
export const HOME: Point = { x: 3500, y: 12000 };

const clampTo = (value: number, high: number) => Math.min(high, Math.max(0, value));

interface Gesture {
  id: number;
  x: number;
  y: number;
  dragged: boolean;
  /** Vom Kartenknopf aus gezogen: Handplatz, sonst null. */
  card: number | null;
  /** War die Karte vorher schon gewählt? */
  was: boolean;
}

interface Stage {
  party: { readonly current: Party | null };
  field: { readonly current: HTMLDivElement | null };
  at: (x: number, y: number, above?: number) => Point;
}

export function useControls({ party: ref, field, at }: Stage) {
  const gesture = useRef<Gesture | null>(null);
  /** Nach dem Ziehen löst der nachfolgende Klick nichts aus. */
  const swallow = useRef(false);

  const inside = (event: PointerEvent) => {
    const box = field.current!.getBoundingClientRect();
    return (
      event.clientX >= box.left &&
      event.clientX <= box.right &&
      event.clientY >= box.top &&
      event.clientY <= box.bottom
    );
  };

  const pointAt = (event: PointerEvent, dragged: boolean) =>
    at(event.clientX, event.clientY, dragged && event.pointerType === 'touch' ? ABOVE : 0);

  /** Mitte der gewählten Karte als Punkt auf dem Feld: Dorthin gleitet sie zurück. */
  function home(): Point {
    const slot = ref.current?.selected() ?? 0;
    const card = field.current!.closest('.wg-troedel')?.querySelectorAll('.wg-karte')[slot];
    const box = card?.getBoundingClientRect();
    return box ? at(box.left + box.width / 2, box.top + box.height / 2) : HOME;
  }

  function down(event: PointerEvent<HTMLElement>, card: number | null) {
    const party = ref.current;
    if (!party || event.button > 0 || gesture.current) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const was = card !== null && party.selected() === card;
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dragged: false, card, was };
    swallow.current = false;
    if (card === null) party.aim(pointAt(event, false));
    else {
      party.aim(null);
      party.select(card);
    }
  }

  /** Mit der Maus folgt die Vorschau auch ohne Taste. */
  function hover(event: PointerEvent) {
    const party = ref.current;
    if (event.pointerType === 'mouse' && party && party.selected() !== null) {
      party.aim(pointAt(event, false));
    }
  }

  function move(event: PointerEvent) {
    const party = ref.current;
    const held = gesture.current;
    if (!held) {
      hover(event);
      return;
    }
    if (held.id !== event.pointerId) return;
    held.dragged ||= Math.hypot(event.clientX - held.x, event.clientY - held.y) > DRAG;
    if (held.card === null || held.dragged) {
      party!.aim(inside(event) ? pointAt(event, held.dragged) : null);
    }
  }

  function up(event: PointerEvent) {
    const party = ref.current;
    const held = gesture.current;
    if (held?.id !== event.pointerId) return;
    gesture.current = null;
    if (held.card !== null) {
      swallow.current = true;
      if (!held.dragged) {
        if (held.was) party!.select(null);
        return;
      }
    }
    if (inside(event)) party!.drop(pointAt(event, held.dragged), home());
    party!.aim(null);
  }

  function cancel() {
    gesture.current = null;
    ref.current?.aim(null);
  }

  const shared = { onPointerMove: move, onPointerUp: up, onPointerCancel: cancel };

  /** Per Tastatur gewählt: gleich aufs Feld, dort zielt man. */
  function choose(slot: number) {
    const party = ref.current;
    if (!party) return;
    party.select(slot);
    if (!party.aimed()) party.aim(HOME);
    field.current!.focus();
  }

  function arrows(event: KeyboardEvent, [dx, dy]: readonly [number, number]) {
    const party = ref.current;
    event.preventDefault();
    const from = party!.aimed() ?? HOME;
    const stride = event.shiftKey ? UNIT / 2 : UNIT;
    party!.aim({ x: clampTo(from.x + dx * stride, WIDTH), y: clampTo(from.y + dy * stride, 15 * UNIT) });
  }

  function enter(event: KeyboardEvent) {
    const party = ref.current;
    event.preventDefault();
    if (event.repeat || party!.resume()) return;
    party!.drop(party!.aimed() ?? HOME, home());
  }

  return {
    field: {
      ...shared,
      onPointerDown: (event: PointerEvent<HTMLElement>) => down(event, null),
      onPointerLeave: () => {
        if (!gesture.current) ref.current?.aim(null);
      },
      onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
    },
    card: (slot: number) => ({
      ...shared,
      onPointerDown: (event: PointerEvent<HTMLElement>) => down(event, slot),
      // Ohne Zeiger (Tastatur, Vorlesehilfe) kommt nur der Klick.
      onClick: () => {
        if (!swallow.current) choose(slot);
        swallow.current = false;
      },
    }),
    onKeyDown(event: KeyboardEvent<HTMLElement>) {
      swallow.current = false;
      if (!ref.current || event.ctrlKey || event.metaKey || event.altKey) return;
      if (['1', '2', '3'].includes(event.key)) {
        event.preventDefault();
        choose(Number(event.key) - 1);
        return;
      }
      if (event.target !== field.current) return;
      const arrow = ARROWS[event.key];
      if (arrow) arrows(event, arrow);
      else if (event.key === 'Enter') enter(event);
    },
  };
}
