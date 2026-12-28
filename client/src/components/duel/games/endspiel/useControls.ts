/*
 * Bedienung: Figur antippen und dann das Ziel, ziehen mit Finger oder Maus, oder Pfeiltasten,
 * Enter und Escape.
 */
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
} from 'react';
import { fileOf, rankOf, type Choice } from 'spiele/endspiel';
import { onFigure } from './geometry';
import { useDrag } from './useDrag';

const ARROWS: Partial<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

/** Doppeltippen: so schnell und so nah (Pixel) zieht der zweite Tipp nach dem Wählen nicht. */
const DOUBLE_MS = 350;
const DOUBLE_PX = 16;

interface Tap {
  at: number;
  x: number;
  y: number;
}

const isDouble = (last: Tap, tap: Tap) =>
  tap.at - last.at < DOUBLE_MS && Math.hypot(tap.x - last.x, tap.y - last.y) < DOUBLE_PX;

const clamp = (value: number) => Math.min(Math.max(value, 0), 7);

/** Nachbarfeld, am Rand bleibt es stehen. */
export const step = (square: number, [dx, dy]: readonly [number, number]) =>
  clamp(rankOf(square) + dy) * 8 + clamp(fileOf(square) + dx);

export function useControls(
  board: RefObject<HTMLDivElement | null>,
  pieces: readonly number[],
  open: readonly Choice[],
  play: (choice: Choice) => void,
  home: number,
) {
  const [selected, setSelected] = useState<number | null>(null);
  const [cursor, setCursor] = useState(home);
  const [promoting, setPromoting] = useState<Choice[] | null>(null);
  /** Wann und wo zuletzt angetippt und gewählt wurde. */
  const chosen = useRef({ at: -Infinity, x: 0, y: 0 });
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

  /**
   * Welche eigene Figur ist unter dem Finger? Gilt für Tippen und Ziehen. Die Figur auf dem
   * Feld selbst geht vor; sonst zählt, wessen Kopf von vorn in das Feld ragt.
   */
  function figureAt(square: number, clientX: number, clientY: number): number | null {
    if (promoting) return null;
    if (movable(square)) return square;
    const rect = board.current!.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 8;
    const y = ((clientY - rect.top) / rect.height) * 8;
    const under = (from: number | null, lifted: boolean) =>
      from !== null && movable(from) && onFigure(from, pieces[from]!, lifted, x, y);
    // Angehoben reicht die gewählte Figur bis in das übernächste Feld.
    if (under(selected, true)) return selected;
    return under(square - 8, false) ? square - 8 : null;
  }

  const drag = useDrag(board, figureAt, attempt);

  function choose(square: number, event: MouseEvent) {
    const pointer = event.detail > 0;
    if (pointer && drag.wasDragged()) return;
    // Ein Tipp neben die offene Umwandlungswahl schließt sie.
    if (promoting) return setPromoting(null);
    setCursor(square);
    const tap = { at: event.timeStamp, x: event.clientX, y: event.clientY };
    const double = pointer && isDouble(chosen.current, tap);
    // Ein erlaubtes Zielfeld geht vor, auch wenn der Kopf der gewählten Figur hineinragt.
    if (selected !== null && !double && attempt(selected, square)) return;
    const next = pick(square, pointer, tap.x, tap.y);
    if (pointer && next !== null) chosen.current = tap;
    setSelected(next);
  }

  /** Die angetippte Figur; dieselbe noch einmal (Feld oder Kopf) wählt ab. */
  function pick(square: number, pointer: boolean, x: number, y: number): number | null {
    let own = movable(square) ? square : null;
    if (pointer) own = figureAt(square, x, y);
    return own === selected ? null : own;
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
