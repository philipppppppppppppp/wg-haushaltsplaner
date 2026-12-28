/** Züge auf Deutsch, für Ansagen: „Springer schlägt f6, Schach“. */
import { inCheck } from './moves.js';
import { KING, PAWN, squareName } from './position.js';
import type { State } from './rules.js';

export const PIECE_NAMES = ['', 'Bauer', 'Springer', 'Läufer', 'Turm', 'Dame', 'König'];

/** Kurze Seite (g-Linie) oder lange. */
function castlingName(from: number, to: number, piece: number): string | null {
  if (Math.abs(piece) !== KING || Math.abs(to - from) !== 2) return null;
  return to > from ? 'Kurze Rochade' : 'Lange Rochade';
}

function suffix(after: State): string {
  if (after.outcome === 'matt' || after.outcome === 'verloren') return ', matt';
  if (after.outcome === 'patt') return ', patt';
  return inCheck(after.position) ? ', Schach' : '';
}

/** Beschreibt den Zug von `from` nach `to`, der aus `before` den Zustand `after` gemacht hat. */
export function describeMove(before: State, after: State, from: number, to: number): string {
  const piece = before.position.board[from]!;
  const castling = castlingName(from, to, piece);
  if (castling) return castling + suffix(after);
  const takes = after.captured.length > before.captured.length;
  const landed = Math.abs(after.position.board[to]!);
  const change = landed === Math.abs(piece) ? '' : `, wird ${PIECE_NAMES[landed]!}`;
  const passing = takes && Math.abs(piece) === PAWN && before.position.board[to] === 0;
  return [
    PIECE_NAMES[Math.abs(piece)],
    takes ? ' schlägt ' : ' nach ',
    squareName(to),
    passing ? ' en passant' : '',
    change,
    suffix(after),
  ].join('');
}
