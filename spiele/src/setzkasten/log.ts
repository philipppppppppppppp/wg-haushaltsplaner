/**
 * Protokoll: drei Ziffern je Zug (Teil 0–2, Spalte 0–7, Zeile 0–7). Ein Protokoll, das vor dem
 * Ende aufhört, ist gültig: Jemand hat beendet.
 */
import { createState, MAX_PIECES, place, type Move, type Slot, type State } from './rules.js';

const PER_MOVE = 3;
export const MAX_LOG_LENGTH = MAX_PIECES * PER_MOVE;
const FORMAT = /^(?:[0-2][0-7][0-7])*$/;

export function encode(moves: readonly Move[]): string {
  return moves.map((move) => `${move.piece}${move.column}${move.row}`).join('');
}

/** Liest die Züge. Falsche Form ergibt null; die Länge wird zuerst geprüft. */
export function decode(log: string): Move[] | null {
  if (log.length > MAX_LOG_LENGTH || !FORMAT.test(log)) return null;
  return Array.from({ length: log.length / PER_MOVE }, (_, i) => {
    const [piece, column, row] = [...log.slice(i * PER_MOVE, (i + 1) * PER_MOVE)].map(Number);
    return { piece: piece as Slot, column: column!, row: row! };
  });
}

/**
 * Spielt ein Protokoll nach. Unmögliche Züge und Züge nach dem Ende ergeben null
 * (nach dem Ende passt nichts mehr, `place` lehnt das selbst ab).
 */
export function replay(seed: number, log: string): State | null {
  const moves = decode(log);
  if (!moves) return null;
  let state = createState(seed);
  for (const move of moves) {
    const result = place(state, move);
    if (!result) return null;
    state = result.state;
  }
  return state;
}

export function score(seed: number, log: string): number | null {
  return replay(seed, log)?.score ?? null;
}
