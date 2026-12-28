/**
 * Setzkasten: 8 × 8 Fächer, immer drei Teile zur Wahl, volle Reihen und Spalten werden geräumt.
 * Alle Funktionen sind rein; ein Zustand wird nie verändert.
 */
import { createRng, type Rng } from '../lib/rng.js';
import { SHAPES, type Cell, type Shape } from './shapes.js';

export const SIZE = 8;
export const HAND = 3;
export const MAX_PIECES = 30;
export const MATERIALS = 6;

export interface Piece {
  readonly shape: string;
  readonly cells: readonly Cell[];
  readonly width: number;
  readonly height: number;
  /** 0 bis 5, wählt das Bild (Holzart). */
  readonly material: number;
}

export type Slot = 0 | 1 | 2;

export interface Move {
  /** Welches der drei Teile. */
  readonly piece: Slot;
  /** Linke obere Ecke des Teils. */
  readonly column: number;
  readonly row: number;
}

export interface State {
  readonly seed: number;
  /** 64 Fächer zeilenweise (Index = Zeile * 8 + Spalte): Material oder null. */
  readonly board: readonly (number | null)[];
  /** Die drei Teile zur Wahl; gelegte sind null. */
  readonly hand: readonly (Piece | null)[];
  readonly placed: number;
  readonly score: number;
  /** Züge in Folge mit mindestens einer geräumten Linie. */
  readonly streak: number;
  /** Alle 30 Teile der Partie, unabhängig von den Zügen. */
  readonly queue: readonly Piece[];
}

export interface Lines {
  readonly rows: readonly number[];
  readonly columns: readonly number[];
}

export interface Placement extends Lines {
  readonly state: State;
  /** Punkte nur dieses Zugs. */
  readonly points: number;
}

const TOTAL_WEIGHT = SHAPES.reduce((sum, shape) => sum + shape.weight, 0);

function drawShape(rng: Rng): Shape {
  let ticket = rng.below(TOTAL_WEIGHT);
  return SHAPES.find((shape) => {
    ticket -= shape.weight;
    return ticket < 0;
  })!;
}

function drawQueue(seed: number): Piece[] {
  const rng = createRng(seed);
  return Array.from({ length: MAX_PIECES }, () => {
    const { id, cells, width, height } = drawShape(rng);
    return { shape: id, cells, width, height, material: rng.below(MATERIALS) };
  });
}

export function createState(seed: number): State {
  const queue = drawQueue(seed);
  const board = Array<number | null>(SIZE * SIZE).fill(null);
  return { seed, board, hand: queue.slice(0, HAND), placed: 0, score: 0, streak: 0, queue };
}

function fitsAt(board: State['board'], piece: Piece, column: number, row: number): boolean {
  if (column < 0 || row < 0 || column + piece.width > SIZE || row + piece.height > SIZE) {
    return false;
  }
  return piece.cells.every(([dx, dy]) => board[(row + dy) * SIZE + column + dx] === null);
}

export function canPlace(state: State, move: Move): boolean {
  const piece = state.hand[move.piece];
  if (!piece || !Number.isInteger(move.column) || !Number.isInteger(move.row)) return false;
  return fitsAt(state.board, piece, move.column, move.row);
}

/** Passt das Teil in diesem Platz der Auswahl noch irgendwo hin? */
export function canFit(state: State, slot: Slot): boolean {
  const piece = state.hand[slot];
  if (!piece) return false;
  return state.board.some((_, i) =>
    fitsAt(state.board, piece, i % SIZE, Math.floor(i / SIZE)),
  );
}

export function isOver(state: State): boolean {
  const slots: readonly Slot[] = [0, 1, 2];
  return state.placed >= MAX_PIECES || !slots.some((slot) => canFit(state, slot));
}

/** Brett mit dem Teil darin; der Zug muss möglich sein. */
function filled(state: State, move: Move): (number | null)[] {
  const piece = state.hand[move.piece]!;
  const board = [...state.board];
  for (const [dx, dy] of piece.cells) {
    board[(move.row + dy) * SIZE + move.column + dx] = piece.material;
  }
  return board;
}

const RANGE = Array.from({ length: SIZE }, (_, i) => i);

function fullLines(board: State['board']): Lines {
  return {
    rows: RANGE.filter((row) => RANGE.every((column) => board[row * SIZE + column] !== null)),
    columns: RANGE.filter((column) => RANGE.every((row) => board[row * SIZE + column] !== null)),
  };
}

/** Für die Vorschau: Welche Linien räumt der Zug? Ein unmöglicher Zug räumt nichts. */
export function linesCompletedBy(state: State, move: Move): Lines {
  if (!canPlace(state, move)) return { rows: [], columns: [] };
  return fullLines(filled(state, move));
}

/** 10 · n² für n Linien, ab dem zweiten Zug in Folge zusätzlich 5 · Serienlänge. */
function linePoints(lines: number, streak: number): number {
  return 10 * lines * lines + (streak >= 2 ? 5 * streak : 0);
}

function nextHand(state: State, slot: Slot, placed: number): (Piece | null)[] {
  if (placed % HAND === 0) return HAND_SLOTS.map((i) => state.queue[placed + i] ?? null);
  return state.hand.map((piece, i) => (i === slot ? null : piece));
}

const HAND_SLOTS = [0, 1, 2] as const;

/** Legt ein Teil und räumt alle vollen Linien gleichzeitig. Unmöglich oder vorbei: null. */
export function place(state: State, move: Move): Placement | null {
  if (state.placed >= MAX_PIECES || !canPlace(state, move)) return null;
  const board = filled(state, move);
  const { rows, columns } = fullLines(board);
  for (const i of RANGE) {
    for (const row of rows) board[row * SIZE + i] = null;
    for (const column of columns) board[i * SIZE + column] = null;
  }
  const lines = rows.length + columns.length;
  const streak = lines > 0 ? state.streak + 1 : 0;
  const size = state.hand[move.piece]!.cells.length;
  const points = size + (lines > 0 ? linePoints(lines, streak) : 0);
  const placed = state.placed + 1;
  const hand = nextHand(state, move.piece, placed);
  const next = { ...state, board, hand, placed, streak, score: state.score + points };
  return { state: next, rows, columns, points };
}
