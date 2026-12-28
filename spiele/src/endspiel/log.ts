/**
 * Protokoll: die Züge von Weiß in UCI-Schreibweise, mit Komma getrennt, höchstens zwölf.
 * Ein Protokoll, das vor dem Ende aufhört, ist gültig: Jemand hat beendet.
 */
import { createState, MAX_MOVES, points, turn, type State } from './rules.js';

export const MAX_LOG_LENGTH = MAX_MOVES * 6;
const MOVE = '[a-h][1-8][a-h][1-8][qrbn]?';
const FORMAT = new RegExp(`^(?:${MOVE}(?:,${MOVE}){0,${MAX_MOVES - 1}})?$`);

export const encode = (moves: readonly string[]) => moves.join(',');

/** Liest die Züge. Falsche Form ergibt null; die Länge wird zuerst geprüft. */
export function decode(log: string): string[] | null {
  if (log.length > MAX_LOG_LENGTH || !FORMAT.test(log)) return null;
  return log === '' ? [] : log.split(',');
}

/** Spielt ein Protokoll samt Antworten nach. Unzulässige Züge ergeben null. */
export function replay(seed: number, log: string): State | null {
  const moves = decode(log);
  if (!moves) return null;
  let state = createState(seed);
  for (const uci of moves) {
    const next = turn(state, uci);
    if (!next) return null;
    state = next;
  }
  return state;
}

export function score(seed: number, log: string): number | null {
  const state = replay(seed, log);
  return state ? points(state) : null;
}
