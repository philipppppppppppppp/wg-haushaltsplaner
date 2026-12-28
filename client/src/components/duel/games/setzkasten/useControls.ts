/* Bedienung: ziehen, antippen und dann ein Feld antippen, oder mit der Tastatur. */
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type RefObject } from 'react';
import { canFit, canPlace, SIZE, type Move, type Slot, type State } from 'spiele/setzkasten';
import { around, fieldAt, inside, type Spot } from './position';
import { useDrag } from './useDrag';
import type { useKasten } from './useKasten';

const ARROWS: Partial<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const CENTER: Spot = { column: 3, row: 3 };

function where(state: State, move: Move): string {
  const fits = canPlace(state, move) ? 'passt' : 'passt nicht';
  const cell = state.board[move.row * SIZE + move.column] === null ? 'frei' : 'belegt';
  return `Spalte ${move.column + 1}, Reihe ${move.row + 1}, ${fits}, Fach ${cell}`;
}

export function useControls(
  kasten: ReturnType<typeof useKasten>,
  board: RefObject<HTMLDivElement | null>,
  tray: RefObject<HTMLDivElement | null>,
) {
  const { state, put, announce } = kasten;
  const [selected, setSelected] = useState<Slot | null>(null);
  const [cursor, setCursor] = useState<Spot | null>(null);
  /** Beim Start und nach einem Zug mit der Tastatur liegt der Fokus bei den Teilen. */
  const refocus = useRef(true);

  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    tray.current?.querySelector<HTMLElement>('button:enabled')?.focus();
  }, [state, tray]);

  // Nach einer Größenänderung liegt die Vorschau nicht mehr unter dem Zeiger.
  useEffect(() => {
    const discard = () => setCursor(null);
    window.addEventListener('resize', discard);
    return () => window.removeEventListener('resize', discard);
  }, []);

  function reset() {
    setSelected(null);
    setCursor(null);
  }

  function drop(move: Move) {
    if (put(move)) reset();
    else announce('Dort passt das Teil nicht.');
  }

  const drag = useDrag(board, (slot, spot) => {
    const move = { piece: slot, ...spot };
    if (canPlace(state, move)) drop(move);
    else reset();
  });

  function pick(slot: Slot, event: MouseEvent) {
    const keyboard = event.detail === 0;
    if (!keyboard && drag.wasDragged()) return;
    if (!canFit(state, slot)) return;
    if (selected === slot) return reset();
    setSelected(slot);
    const spot = keyboard ? around(state.hand[slot]!, CENTER) : null;
    setCursor(spot);
    if (!spot) return;
    board.current?.focus();
    announce(where(state, { piece: slot, ...spot }));
  }

  function leave(slot: Slot) {
    reset();
    tray.current?.querySelector<HTMLElement>(`[data-slot="${slot}"]`)?.focus();
  }

  function move(slot: Slot, [dx, dy]: readonly [number, number]) {
    const piece = state.hand[slot]!;
    const from = cursor ?? around(piece, CENTER);
    const spot = inside(piece, { column: from.column + dx, row: from.row + dy });
    setCursor(spot);
    announce(where(state, { piece: slot, ...spot }));
  }

  function confirm(slot: Slot) {
    if (!cursor) return;
    const next = { piece: slot, ...cursor };
    refocus.current = canPlace(state, next);
    drop(next);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (selected === null) return;
    const step = ARROWS[event.key];
    const enter = event.key === 'Enter' || event.key === ' ';
    if (!step && !enter && event.key !== 'Escape') return;
    // Auch Escape: sonst fragt der Rahmen gleich nach dem Beenden.
    event.preventDefault();
    event.stopPropagation();
    if (step) move(selected, step);
    else if (enter) confirm(selected);
    else leave(selected);
  }

  function spotAt(event: MouseEvent): Spot | null {
    const piece = selected === null ? null : state.hand[selected];
    if (!piece) return null;
    const rect = board.current!.getBoundingClientRect();
    return around(piece, fieldAt(rect, event.clientX, event.clientY));
  }

  function onClick(event: MouseEvent) {
    const spot = spotAt(event);
    if (!spot || selected === null) return;
    setCursor(spot);
    drop({ piece: selected, ...spot });
  }

  function onHover(event: MouseEvent) {
    const spot = spotAt(event);
    if (spot) setCursor(spot);
  }

  function preview(): Move | null {
    if (drag.drag) {
      const under = { piece: drag.drag.slot, ...drag.drag.spot };
      return canPlace(state, under) ? under : null;
    }
    return selected !== null && cursor ? { piece: selected, ...cursor } : null;
  }

  return { selected, drag, pick, onKeyDown, onClick, onHover, preview: preview() };
}
