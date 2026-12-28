/**
 * Der Rechengegner: Alpha-Beta über zwei Halbzüge, danach nur noch Schläge. Ohne Uhr und Zufall,
 * gleiche Stellung ergibt immer denselben Zug; bei Gleichstand gilt der erste in fester Reihenfolge.
 * Eine Knotengrenze beendet die Ruhesuche, damit eine Antwort immer schnell fertig ist.
 */
import {
  EN_PASSANT,
  fromOf,
  hasLegalMove,
  inCheck,
  isSafe,
  kindOf,
  legalMoves,
  makeMove,
  promotionOf,
  pseudoMoves,
  toOf,
  unmakeMove,
  type Move,
} from './moves.js';
import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK, WHITE, type Position } from './position.js';

export const NODE_LIMIT = 6000;
const DEPTH = 2;
const MATE = 1_000_000;
const INFINITY = 2 * MATE;

const VALUES = [0, 100, 300, 320, 500, 900, 0];

/** Nähe zur Brettmitte: 0 am Rand, 3 in der Mitte, je Linie oder Reihe. */
const toCenter = (line: number) => 3.5 - Math.abs(line - 3.5) - 0.5;

/** Feldwert aus Sicht der eigenen Seite; `rank` 0 ist die eigene Grundreihe. */
function squareValue(piece: number, file: number, rank: number): number {
  const center = toCenter(file) + toCenter(rank);
  if (piece === PAWN) return rank * rank * 2 + toCenter(file) * 3;
  if (piece === KNIGHT) return center * 8;
  if (piece === BISHOP) return center * 5;
  if (piece === ROOK) return rank === 6 ? 15 : 0;
  return piece === QUEEN ? center * 2 : 0;
}

/** Material und Feld je (Figur, Feld) aus Sicht der Seite selbst. */
const TABLE: number[][] = VALUES.map((value, piece) =>
  Array.from({ length: 64 }, (_, square) => value + squareValue(piece, square & 7, square >> 3)),
);

/** Bis zu so viel gegnerischem Material (ohne Bauern) gilt für den König das Endspiel. */
const ENDGAME = 1300;

/**
 * Der König: mit vielen Gegnern bleibt er hinten, im Endspiel sucht er die Mitte (dort ist er
 * schwerer mattzusetzen).
 */
function kingValue(square: number, color: number, enemy: number): number {
  const rank = color === WHITE ? square >> 3 : 7 - (square >> 3);
  if (enemy > ENDGAME) return -15 * rank;
  return (toCenter(square & 7) + toCenter(rank)) * 6;
}

/** Bewertung aus Sicht der Seite am Zug. */
function evaluate({ board, side }: Position): number {
  let sum = 0;
  let whiteForce = 0;
  let blackForce = 0;
  let whiteKing = 0;
  let blackKing = 0;
  for (let square = 0; square < 64; square += 1) {
    const piece = board[square]!;
    if (piece === 0) continue;
    if (piece === KING) whiteKing = square;
    else if (piece === -KING) blackKing = square;
    else if (piece > 0) {
      sum += TABLE[piece]![square]!;
      if (piece !== PAWN) whiteForce += VALUES[piece]!;
    } else {
      // Für Schwarz ist das Brett gespiegelt.
      sum -= TABLE[-piece]![square ^ 56]!;
      if (piece !== -PAWN) blackForce += VALUES[-piece]!;
    }
  }
  sum += kingValue(whiteKing, WHITE, blackForce) - kingValue(blackKing, -WHITE, whiteForce);
  return side === WHITE ? sum : -sum;
}

/** Schläge (wertvollstes Opfer, billigster Schläger) und Umwandlungen zuerst. */
function rank(position: Position, move: Move): number {
  const victim =
    kindOf(move) === EN_PASSANT ? PAWN : Math.abs(position.board[toOf(move)]!);
  const promotion = VALUES[promotionOf(move)]!;
  if (!victim) return promotion;
  return 10_000 + VALUES[victim]! * 10 - Math.abs(position.board[fromOf(move)]!) + promotion;
}

const isTactical = (position: Position, move: Move) =>
  position.board[toOf(move)] !== 0 || kindOf(move) === EN_PASSANT || promotionOf(move) === QUEEN;

/** Sortiert stabil: Gleich gute behalten die Reihenfolge der Zugerzeugung. */
function ordered(position: Position, moves: Move[]): Move[] {
  return moves
    .map((move) => [move, rank(position, move)] as const)
    .sort((a, b) => b[1] - a[1])
    .map(([move]) => move);
}

interface Search {
  nodes: number;
}

/** Nur Schläge weiterrechnen, bis die Stellung ruhig ist. Matt am Ende wird erkannt. */
function quiesce(position: Position, alpha: number, beta: number, search: Search): number {
  search.nodes += 1;
  if (inCheck(position) && !hasLegalMove(position)) return -MATE;
  let best = evaluate(position);
  if (best >= beta || search.nodes >= NODE_LIMIT) return best;
  const captures = pseudoMoves(position).filter((move) => isTactical(position, move));
  for (const move of ordered(position, captures)) {
    if (!isSafe(position, move)) continue;
    const undo = makeMove(position, move);
    const value = -quiesce(position, -beta, -Math.max(alpha, best), search);
    unmakeMove(position, move, undo);
    if (value > best) best = value;
    if (best >= beta) break;
  }
  return best;
}

function negamax(
  position: Position,
  depth: number,
  alpha: number,
  beta: number,
  search: Search,
): number {
  if (depth === 0) return quiesce(position, alpha, beta, search);
  const moves = legalMoves(position);
  if (moves.length === 0) return inCheck(position) ? -MATE - depth : 0;
  let best = -INFINITY;
  for (const move of ordered(position, moves)) {
    const undo = makeMove(position, move);
    const value = -negamax(position, depth - 1, -beta, -Math.max(alpha, best), search);
    unmakeMove(position, move, undo);
    if (value > best) best = value;
    if (best >= beta) break;
  }
  return best;
}

/** Der Zug für die Seite am Zug, null wenn es keinen gibt. */
export function chooseMove(position: Position): Move | null {
  const search: Search = { nodes: 0 };
  let best = -INFINITY;
  let chosen: Move | null = null;
  for (const move of ordered(position, legalMoves(position))) {
    const undo = makeMove(position, move);
    const value = -negamax(position, DEPTH - 1, -INFINITY, -best, search);
    unmakeMove(position, move, undo);
    if (value > best) {
      best = value;
      chosen = move;
    }
  }
  return chosen;
}
