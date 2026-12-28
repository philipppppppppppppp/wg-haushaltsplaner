/**
 * Zugerzeugung. Ein Zug ist eine Zahl: Start, Ziel (je 6 Bit), Umwandlungsfigur, Art.
 */
import {
  BISHOP_LINES,
  isAttacked,
  KING_TARGETS,
  KNIGHT_TARGETS,
  PAWN_CAPTURES,
  ROOK_LINES,
} from './attacks.js';
import {
  BISHOP,
  BLACK_LONG,
  BLACK_SHORT,
  KING,
  KNIGHT,
  PAWN,
  QUEEN,
  ROOK,
  WHITE,
  WHITE_LONG,
  WHITE_SHORT,
  type Color,
  type Position,
} from './position.js';

export const NORMAL = 0;
export const EN_PASSANT = 1;
export const CASTLE = 2;
export const DOUBLE = 3;

export type Move = number;

export const pack = (from: number, to: number, promotion = 0, kind = NORMAL): Move =>
  from | (to << 6) | (promotion << 12) | (kind << 15);
export const fromOf = (move: Move) => move & 63;
export const toOf = (move: Move) => (move >> 6) & 63;
export const promotionOf = (move: Move) => (move >> 12) & 7;
export const kindOf = (move: Move) => move >> 15;

const PROMOTIONS = [QUEEN, ROOK, BISHOP, KNIGHT];

/** Ein Bauernzug auf ein Ziel: auf der letzten Reihe vierfach. */
function pushPawn(out: Move[], from: number, to: number, kind = NORMAL): void {
  if (to >= 56 || to < 8) for (const piece of PROMOTIONS) out.push(pack(from, to, piece));
  else out.push(pack(from, to, 0, kind));
}

function pawnAdvances(position: Position, from: number, out: Move[]): void {
  const { board, side } = position;
  const one = from + 8 * side;
  if (board[one] !== 0) return;
  pushPawn(out, from, one);
  const startRank = side === WHITE ? 1 : 6;
  if (from >> 3 === startRank && board[one + 8 * side] === 0) {
    out.push(pack(from, one + 8 * side, 0, DOUBLE));
  }
}

function pawnCaptures(position: Position, from: number, out: Move[]): void {
  const { board, side, ep } = position;
  for (const to of PAWN_CAPTURES[side === WHITE ? 0 : 1][from]!) {
    if (board[to]! * side < 0) pushPawn(out, from, to);
    else if (to === ep) out.push(pack(from, to, 0, EN_PASSANT));
  }
}

function jumpMoves(position: Position, from: number, targets: readonly number[], out: Move[]): void {
  for (const to of targets) {
    if (position.board[to]! * position.side <= 0) out.push(pack(from, to));
  }
}

function slideMoves(position: Position, from: number, rays: readonly number[][], out: Move[]): void {
  const { board, side } = position;
  for (const line of rays) {
    for (const to of line) {
      const target = board[to]!;
      if (target * side > 0) break;
      out.push(pack(from, to));
      if (target !== 0) break;
    }
  }
}

interface Castle {
  right: number;
  color: Color;
  king: number;
  rook: number;
  /** Müssen leer sein. */
  empty: number[];
  /** Dürfen nicht angegriffen sein (Start, Durchgang, Ziel). */
  safe: number[];
  to: number;
}

const CASTLES: Castle[] = [
  { right: WHITE_SHORT, color: 1, king: 4, rook: 7, empty: [5, 6], safe: [4, 5, 6], to: 6 },
  { right: WHITE_LONG, color: 1, king: 4, rook: 0, empty: [1, 2, 3], safe: [4, 3, 2], to: 2 },
  { right: BLACK_SHORT, color: -1, king: 60, rook: 63, empty: [61, 62], safe: [60, 61, 62], to: 62 },
  { right: BLACK_LONG, color: -1, king: 60, rook: 56, empty: [57, 58, 59], safe: [60, 59, 58], to: 58 },
];

function mayCastle({ board, side, castling }: Position, castle: Castle): boolean {
  if (castle.color !== side || !(castling & castle.right)) return false;
  if (board[castle.king] !== KING * side || board[castle.rook] !== ROOK * side) return false;
  if (castle.empty.some((square) => board[square] !== 0)) return false;
  return !castle.safe.some((square) => isAttacked(board, square, side === WHITE ? -1 : 1));
}

function castleMoves(position: Position, out: Move[]): void {
  for (const castle of CASTLES) {
    if (mayCastle(position, castle)) out.push(pack(castle.king, castle.to, 0, CASTLE));
  }
}

type Generator = (position: Position, from: number, out: Move[]) => void;

const GENERATORS: Record<number, Generator> = {
  [PAWN]: (position, from, out) => {
    pawnAdvances(position, from, out);
    pawnCaptures(position, from, out);
  },
  [KNIGHT]: (position, from, out) => jumpMoves(position, from, KNIGHT_TARGETS[from]!, out),
  [BISHOP]: (position, from, out) => slideMoves(position, from, BISHOP_LINES[from]!, out),
  [ROOK]: (position, from, out) => slideMoves(position, from, ROOK_LINES[from]!, out),
  [QUEEN]: (position, from, out) => {
    slideMoves(position, from, ROOK_LINES[from]!, out);
    slideMoves(position, from, BISHOP_LINES[from]!, out);
  },
  [KING]: (position, from, out) => jumpMoves(position, from, KING_TARGETS[from]!, out),
};

/** Alle Züge ohne Rücksicht darauf, ob der eigene König danach im Schach steht. */
export function pseudoMoves(position: Position): Move[] {
  const out: Move[] = [];
  const { board, side } = position;
  for (let from = 0; from < 64; from += 1) {
    const piece = board[from]! * side;
    if (piece > 0) GENERATORS[piece]!(position, from, out);
  }
  castleMoves(position, out);
  return out;
}

export interface Undo {
  captured: number;
  castling: number;
  ep: number;
  halfmove: number;
  moved: number;
}

/** Rechte, die verloren gehen, wenn auf dem Feld etwas geschieht. */
const LOST: number[] = Array.from({ length: 64 }, () => 0);
for (const { right, king, rook } of CASTLES) {
  LOST[king] = LOST[king]! | right;
  LOST[rook] = LOST[rook]! | right;
}

/** Turmfelder der Rochade zum Königsziel. */
function rookSquares(to: number): [number, number] {
  return (to & 7) === 6 ? [to + 1, to - 1] : [to - 2, to + 1];
}

function moveRook(board: number[], from: number, to: number): void {
  board[to] = board[from]!;
  board[from] = 0;
}

export function makeMove(position: Position, move: Move): Undo {
  const { board, side } = position;
  const from = fromOf(move);
  const to = toOf(move);
  const kind = kindOf(move);
  const moved = board[from]!;
  const passed = to - 8 * side;
  const captured = kind === EN_PASSANT ? board[passed]! : board[to]!;
  const undo = { captured, moved, castling: position.castling, ep: position.ep, halfmove: position.halfmove };
  if (kind === EN_PASSANT) board[passed] = 0;
  board[to] = promotionOf(move) ? promotionOf(move) * side : moved;
  board[from] = 0;
  if (kind === CASTLE) moveRook(board, ...rookSquares(to));
  position.castling &= ~(LOST[from]! | LOST[to]!);
  position.ep = kind === DOUBLE ? from + 8 * side : -1;
  position.halfmove = captured || Math.abs(moved) === PAWN ? 0 : position.halfmove + 1;
  position.side = side === WHITE ? -1 : 1;
  return undo;
}

export function unmakeMove(position: Position, move: Move, undo: Undo): void {
  const { board } = position;
  const from = fromOf(move);
  const to = toOf(move);
  const kind = kindOf(move);
  position.side = position.side === WHITE ? -1 : 1;
  board[from] = undo.moved;
  board[to] = undo.captured;
  if (kind === EN_PASSANT) {
    board[to] = 0;
    board[to - 8 * position.side] = undo.captured;
  }
  if (kind === CASTLE) {
    const [home, landed] = rookSquares(to);
    moveRook(board, landed, home);
  }
  position.castling = undo.castling;
  position.ep = undo.ep;
  position.halfmove = undo.halfmove;
}

/** Steht der König der Farbe im Schach? */
export function inCheck(position: Position, color: Color = position.side): boolean {
  const king = position.board.indexOf(KING * color);
  return isAttacked(position.board, king, color === WHITE ? -1 : 1);
}

/** Darf der (pseudo-)Zug gespielt werden? */
export function isSafe(position: Position, move: Move): boolean {
  const color = position.side;
  const undo = makeMove(position, move);
  const safe = !inCheck(position, color);
  unmakeMove(position, move, undo);
  return safe;
}

export const legalMoves = (position: Position): Move[] =>
  pseudoMoves(position).filter((move) => isSafe(position, move));

export const hasLegalMove = (position: Position): boolean =>
  pseudoMoves(position).some((move) => isSafe(position, move));

/** Anzahl der Stellungen nach `depth` Halbzügen (Prüfzahlen der Zugerzeugung). */
export function perft(position: Position, depth: number): number {
  const moves = legalMoves(position);
  if (depth <= 1) return moves.length;
  let nodes = 0;
  for (const move of moves) {
    const undo = makeMove(position, move);
    nodes += perft(position, depth - 1);
    unmakeMove(position, move, undo);
  }
  return nodes;
}
