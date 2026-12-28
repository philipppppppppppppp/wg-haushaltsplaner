/*
 * Bedienung: Figur antippen und dann das Ziel, ziehen mit Finger oder Maus, oder Pfeiltasten,
 * Enter und Escape.
 */
import {
  useEffect,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
} from 'react';
import { fileOf, rankOf, type Choice } from 'spiele/endspiel';
import { useDrag } from './useDrag';

const ARROWS: Partial<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

const clamp = (value: number) => Math.min(Math.max(value, 0), 7);

/** Nachbarfeld, am Rand bleibt es stehen. */
export const step = (square: number, [dx, dy]: readonly [number, number]) =>
  clamp(rankOf(square) + dy) * 8 + clamp(fileOf(square) + dx);

export function useControls(
  board: RefObject<HTMLDivElement | null>,
  open: readonly Choice[],
  play: (choice: Choice) => void,
  home: number,
) {
  const [selected, setSelected] = useState<number | null>(null);
  const [cursor, setCursor] = useState(home);
  const [promoting, setPromoting] = useState<Choice[] | null>(null);
  const movable = (square: number) => open.some((choice) => choice.from === square);
  const between = (from: number, to: number) =>
    open.filter((choice) => choice.from === from && choice.to === to);

  const focus = (square: number) => {
    setCursor(square);
    board.current?.querySelector<HTMLElement>(`[data-square="${square}"]`)?.focus();
  };

  useEffect(() => {
    board.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
  }, [board]);

  /** Zieht, wenn es den Zug gibt; beim Umwandeln wird erst gefragt. */
  function attempt(from: number, to: number): boolean {
    const found = between(from, to);
    if (found.length === 0) return false;
    setSelected(null);
    setCursor(to);
    if (found.length > 1) setPromoting(found);
    else play(found[0]!);
    return true;
  }

  const drag = useDrag(board, movable, attempt);

  /**
   * Figuren ragen über ihr Feld hinaus nach hinten: Wer auf den Kopf tippt, meint die Figur
   * davor.
   */
  function meant(square: number): number {
    const below = square - 8;
    return !movable(square) && below >= 0 && movable(below) ? below : square;
  }

  function choose(square: number, event: MouseEvent) {
    const pointer = event.detail > 0;
    if (pointer && drag.wasDragged()) return;
    setCursor(square);
    if (selected !== null && attempt(selected, square)) return;
    const own = pointer ? meant(square) : square;
    setSelected(movable(own) && own !== selected ? own : null);
  }

  function onKeyDown(event: KeyboardEvent) {
    const direction = ARROWS[event.key];
    if (direction) {
      event.preventDefault();
      focus(step(cursor, direction));
      return;
    }
    if (event.key !== 'Escape' || selected === null) return;
    // Sonst fragt der Rahmen gleich nach dem Beenden.
    event.preventDefault();
    event.stopPropagation();
    focus(selected);
    setSelected(null);
  }

  function promote(choice: Choice | null) {
    setPromoting(null);
    if (choice) play(choice);
    focus(choice ? choice.to : cursor);
  }

  return {
    cursor,
    selected: drag.dragged?.from ?? selected,
    promoting,
    promote,
    choose,
    onKeyDown,
    drag,
  };
}
