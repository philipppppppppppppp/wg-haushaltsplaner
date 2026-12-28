/* Ziehen mit Pointer Events (Finger, Stift und Maus gleich). */
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type RefObject } from 'react';
import { fileOf, rankOf } from 'spiele/endspiel';

/** So weit darf ein Antippen wackeln, bevor es ein Ziehen ist. */
const SLACK = 6;

interface Start {
  from: number;
  id: number;
  x: number;
  y: number;
  /** Vom Zeiger zur Feldmitte: Die Figur springt beim Greifen nicht. */
  dx: number;
  dy: number;
}

export interface Dragged {
  from: number;
  /** Versatz der Figur zu ihrem Feld in Pixeln. */
  style: CSSProperties;
}

export function useDrag(
  board: RefObject<HTMLElement | null>,
  figureAt: (square: number, x: number, y: number) => number | null,
  onDrop: (from: number, to: number) => void,
) {
  const start = useRef<Start | null>(null);
  const [dragged, setDragged] = useState<Dragged | null>(null);
  /** Nach dem Ziehen folgt bei der Maus noch ein Klick; der zählt nicht. */
  const moved = useRef(false);

  /** Das Feld unter der Figur, -1 neben dem Brett. */
  function squareAt(x: number, y: number): number {
    const rect = board.current!.getBoundingClientRect();
    const file = Math.floor(((x - rect.left) / rect.width) * 8);
    const row = Math.floor(((y - rect.top) / rect.height) * 8);
    return file < 0 || file > 7 || row < 0 || row > 7 ? -1 : (7 - row) * 8 + file;
  }

  function stop() {
    start.current = null;
    setDragged(null);
  }

  useEffect(() => {
    // Zurück (Rücktaste) bricht das Ziehen ab; das Loslassen danach zieht nicht mehr.
    window.addEventListener('popstate', stop);
    return () => window.removeEventListener('popstate', stop);
  }, []);

  const handlers = (square: number) => ({
    onPointerDown(event: PointerEvent<HTMLElement>) {
      moved.current = false;
      if (event.button !== 0 || start.current) return;
      const piece = figureAt(square, event.clientX, event.clientY);
      if (piece === null) return;
      const rect = board.current!.getBoundingClientRect();
      const dx = rect.left + ((fileOf(piece) + 0.5) / 8) * rect.width - event.clientX;
      const dy = rect.top + ((7.5 - rankOf(piece)) / 8) * rect.height - event.clientY;
      const { clientX: x, clientY: y, pointerId: id } = event;
      start.current = { from: piece, id, x, y, dx, dy };
      event.currentTarget.setPointerCapture?.(id);
    },
    onPointerMove(event: PointerEvent) {
      const from = start.current;
      if (from?.id !== event.pointerId) return;
      const x = event.clientX - from.x;
      const y = event.clientY - from.y;
      if (!moved.current && Math.abs(x) + Math.abs(y) < SLACK) return;
      moved.current = true;
      setDragged({ from: from.from, style: { translate: `${x}px ${y}px` } });
    },
    onPointerUp(event: PointerEvent) {
      const from = start.current;
      if (from?.id !== event.pointerId) return;
      if (moved.current) onDrop(from.from, squareAt(event.clientX + from.dx, event.clientY + from.dy));
      stop();
    },
    onPointerCancel: stop,
  });

  return { dragged, handlers, wasDragged: () => moved.current };
}
