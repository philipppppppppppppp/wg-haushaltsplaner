/** Vorberechnete Ziele je Feld und die Frage, ob ein Feld angegriffen ist. */
import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK, type Color } from './position.js';

type Step = readonly [number, number];

const KNIGHT_STEPS: Step[] = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const STRAIGHT: Step[] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const DIAGONAL: Step[] = [[1, 1], [1, -1], [-1, -1], [-1, 1]];

const SQUARES = Array.from({ length: 64 }, (_, i) => i);

/** Die Felder in einer Richtung, höchstens `length` Schritte. */
function ray(from: number, [dx, dy]: Step, length: number): number[] {
  const out: number[] = [];
  let x = (from & 7) + dx;
  let y = (from >> 3) + dy;
  while (out.length < length && x >= 0 && x < 8 && y >= 0 && y < 8) {
    out.push(y * 8 + x);
    x += dx;
    y += dy;
  }
  return out;
}

const jumps = (steps: Step[]) => SQUARES.map((s) => steps.flatMap((step) => ray(s, step, 1)));
const lines = (steps: Step[]) =>
  SQUARES.map((s) => steps.map((step) => ray(s, step, 7)).filter((line) => line.length > 0));

export const KNIGHT_TARGETS = jumps(KNIGHT_STEPS);
export const KING_TARGETS = jumps([...STRAIGHT, ...DIAGONAL]);
export const ROOK_LINES = lines(STRAIGHT);
export const BISHOP_LINES = lines(DIAGONAL);
/** Felder, die ein Bauer der Farbe von s aus schlägt; Index 0 Weiß, 1 Schwarz. */
export const PAWN_CAPTURES = [
  jumps([[-1, 1], [1, 1]]),
  jumps([[-1, -1], [1, -1]]),
] as const;

function hasPiece(board: readonly number[], squares: readonly number[], piece: number): boolean {
  for (const square of squares) if (board[square] === piece) return true;
  return false;
}

/** Steht am Ende eines Strahls der Läufer, Turm (`slider`) oder die Dame der Farbe? */
function slides(
  board: readonly number[],
  rays: readonly number[][],
  slider: number,
  queen: number,
): boolean {
  for (const line of rays) {
    for (const square of line) {
      const piece = board[square]!;
      if (piece === 0) continue;
      if (piece === slider || piece === queen) return true;
      break;
    }
  }
  return false;
}

export function isAttacked(board: readonly number[], square: number, by: Color): boolean {
  // Ein Bauer greift `square` an, wenn er von dort aus gegen seine Richtung zu finden ist.
  const pawns = PAWN_CAPTURES[by === 1 ? 1 : 0][square]!;
  return (
    hasPiece(board, pawns, PAWN * by) ||
    hasPiece(board, KNIGHT_TARGETS[square]!, KNIGHT * by) ||
    hasPiece(board, KING_TARGETS[square]!, KING * by) ||
    slides(board, ROOK_LINES[square]!, ROOK * by, QUEEN * by) ||
    slides(board, BISHOP_LINES[square]!, BISHOP * by, QUEEN * by)
  );
}
