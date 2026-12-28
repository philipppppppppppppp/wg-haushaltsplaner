/* Ziehen mit Pointer Events (Finger, Stift und Maus gleich). */
import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import type { Piece, Slot } from 'spiele/setzkasten';
import { lift, spotUnder, type Lifted, type Spot } from './position';

/** So weit darf ein Antippen wackeln, bevor es ein Ziehen ist. */
const SLACK = 6;

export interface Drag {
  slot: Slot;
  piece: Lifted;
  spot: Spot;
}

interface Start {
  slot: Slot;
  piece: Piece;
  x: number;
  y: number;
  id: number;
}

export function useDrag(
  board: RefObject<HTMLElement | null>,
  onDrop: (slot: Slot, spot: Spot) => void,
) {
  const start = useRef<Start | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  /** Nach dem Ziehen folgt bei der Maus noch ein Klick; der zählt nicht. */
  const dragged = useRef(false);

  function at(event: PointerEvent): Drag {
    const { slot, piece } = start.current!;
    const rect = board.current!.getBoundingClientRect();
    const lifted = lift(piece, rect, event.clientX, event.clientY, event.pointerType === 'mouse');
    return { slot, piece: lifted, spot: spotUnder(rect, lifted) };
  }

  function stop() {
    start.current = null;
    setDrag(null);
  }

  useEffect(() => {
    // Zurück (Rücktaste) bricht das Ziehen ab; das Loslassen danach legt nichts mehr.
    const abort = () => {
      start.current = null;
      setDrag(null);
    };
    // Nach einer Größenänderung stimmen Lage und Maße nicht mehr; die nächste Bewegung rechnet neu.
    const discard = () => setDrag(null);
    window.addEventListener('popstate', abort);
    window.addEventListener('resize', discard);
    return () => {
      window.removeEventListener('popstate', abort);
      window.removeEventListener('resize', discard);
    };
  }, []);

  const handlers = (slot: Slot, piece: Piece) => ({
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.button !== 0 || start.current) return;
      dragged.current = false;
      start.current = { slot, piece, x: event.clientX, y: event.clientY, id: event.pointerId };
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    onPointerMove(event: PointerEvent) {
      const from = start.current;
      if (from?.id !== event.pointerId) return;
      const moved = Math.abs(event.clientX - from.x) + Math.abs(event.clientY - from.y);
      if (!dragged.current && moved < SLACK) return;
      dragged.current = true;
      setDrag(at(event));
    },
    onPointerUp(event: PointerEvent) {
      if (start.current?.id !== event.pointerId) return;
      if (dragged.current) onDrop(slot, at(event).spot);
      stop();
    },
    onPointerCancel(event: PointerEvent) {
      if (start.current?.id === event.pointerId) stop();
    },
  });

  return { drag, handlers, wasDragged: () => dragged.current };
}
