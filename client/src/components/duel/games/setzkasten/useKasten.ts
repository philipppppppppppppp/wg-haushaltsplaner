/* Stand der Partie: Züge, Protokoll, Punkte, Ansagen und verblassende Steine. */
import { useEffect, useRef, useState } from 'react';
import {
  createState,
  decode,
  encode,
  isOver,
  MAX_PIECES,
  place,
  replay,
  SIZE,
  type Move,
  type Placement,
  type State,
} from 'spiele/setzkasten';
import type { GameProps } from '../types';

export interface Gone {
  column: number;
  row: number;
  material: number;
}

interface Party {
  state: State;
  moves: Move[];
}

const FADE_MS = 180;

/** Ein unbrauchbares Protokoll beginnt von vorn. */
function restore(seed: number, log: string): Party {
  const state = replay(seed, log);
  return state ? { state, moves: decode(log)! } : { state: createState(seed), moves: [] };
}

function restText(state: State): string {
  const left = MAX_PIECES - state.placed;
  return left === 1 ? 'Noch 1 Teil' : `Noch ${left} Teile`;
}

const endText = (state: State) =>
  state.placed >= MAX_PIECES ? 'Alle 30 Teile sind gelegt.' : 'Nichts passt mehr.';

const counted = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function announcement(stones: number, { rows, columns, state }: Placement): string {
  return [
    `${counted(stones, 'Stein', 'Steine')} gelegt`,
    rows.length > 0 && `${counted(rows.length, 'Reihe', 'Reihen')} geräumt`,
    columns.length > 0 && `${counted(columns.length, 'Spalte', 'Spalten')} geräumt`,
    counted(state.score, 'Punkt', 'Punkte'),
  ]
    .filter(Boolean)
    .join(', ');
}

/** Alle Steine der geräumten Linien, auch die eben gelegten. */
function cleared(before: State, move: Move, { rows, columns }: Placement): Gone[] {
  const piece = before.hand[move.piece]!;
  const board = [...before.board];
  for (const [x, y] of piece.cells) board[(move.row + y) * SIZE + move.column + x] = piece.material;
  return board.flatMap((material, index) => {
    const column = index % SIZE;
    const row = Math.floor(index / SIZE);
    const hit = rows.includes(row) || columns.includes(column);
    return hit && material !== null ? [{ column, row, material }] : [];
  });
}

const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

function useFading() {
  const [gone, setGone] = useState<Gone[]>([]);
  useEffect(() => {
    if (gone.length === 0) return;
    const timer = setTimeout(() => setGone([]), FADE_MS);
    return () => clearTimeout(timer);
  }, [gone]);
  return [gone, setGone] as const;
}

export function useKasten({ seed, log, onScore, onDone }: GameProps) {
  const [party, setParty] = useState(() => restore(seed, log));
  const [news, setNews] = useState('');
  const [gone, setGone] = useFading();
  const reported = useRef<Party | null>(null);

  useEffect(() => {
    if (reported.current === party) return;
    reported.current = party;
    const { state, moves } = party;
    const packed = encode(moves);
    onScore({ score: state.score, rest: restText(state), log: packed });
    if (isOver(state)) onDone(packed, endText(state));
  }, [party, onScore, onDone]);

  /** Legt das Teil; unmöglich: false. */
  function put(move: Move): boolean {
    const result = place(party.state, move);
    if (!result) return false;
    const stones = party.state.hand[move.piece]!.cells.length;
    setNews(announcement(stones, result));
    if (!reducedMotion()) setGone(cleared(party.state, move, result));
    setParty({ state: result.state, moves: [...party.moves, move] });
    return true;
  }

  return { state: party.state, put, gone, news, announce: setNews };
}
