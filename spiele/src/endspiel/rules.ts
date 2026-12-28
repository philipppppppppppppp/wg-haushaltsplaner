/**
 * Endspiel: Weiß spielt höchstens zwölf Züge gegen den Rechengegner. Ein Zustand ändert sich nie,
 * jeder Zug ergibt einen neuen.
 */
import { chooseMove } from './bot.js';
import {
  fromOf,
  hasLegalMove,
  inCheck,
  legalMoves,
  makeMove,
  promotionOf,
  toOf,
  EN_PASSANT,
  kindOf,
  type Move,
} from './moves.js';
import {
  BISHOP,
  BLACK,
  copyPosition,
  KNIGHT,
  parseFen,
  squareName,
  toFen,
  WHITE,
  type Position,
} from './position.js';
import { POSITIONS } from './positions.js';

export const MAX_MOVES = 12;
/** Materialwert je Figur, Index wie in position.ts. */
export const MATERIAL = [0, 1, 3, 3, 5, 9, 0];
const PROMOTION_LETTERS = '  nbrq';

/** „laeuft“: Die Partie geht weiter. „aus“: Die zwölf Züge sind gespielt. */
export type Outcome = 'laeuft' | 'matt' | 'verloren' | 'patt' | 'wiederholung' | 'fuenfzig' | 'material' | 'aus';

export interface State {
  position: Position;
  /** Alle Stellungen bisher, für die dreifache Wiederholung. */
  seen: readonly string[];
  /** Züge von Weiß in UCI-Schreibweise. */
  moves: readonly string[];
  outcome: Outcome;
  /** Geschlagene Figuren in der Reihenfolge, wie sie vom Brett kamen (Vorzeichen = Farbe). */
  captured: readonly number[];
  /** Materialvorsprung von Weiß in der Startstellung. */
  start: number;
  /** Letzter Zug des Gegners. */
  last: { from: number; to: number } | null;
}

export const toUci = (move: Move) =>
  `${squareName(fromOf(move))}${squareName(toOf(move))}${PROMOTION_LETTERS[promotionOf(move)]!.trim()}`;

/** Stellungsschlüssel: Brett, Seite, Rechte und ein En-passant-Feld nur, wenn man dort schlagen kann. */
export function positionKey(position: Position): string {
  const canTake = position.ep >= 0 && legalMoves(position).some((m) => kindOf(m) === EN_PASSANT);
  return toFen({ ...position, ep: canTake ? position.ep : -1, halfmove: 0 });
}

/** Kein Matt mehr möglich: nur Könige, ein einzelner Läufer oder Springer, Läufer gleicher Felder. */
export function insufficientMaterial({ board }: Position): boolean {
  const rest = board.flatMap((piece, square) => {
    const kind = Math.abs(piece);
    return kind === 0 || kind === 6 ? [] : [{ kind, color: (square + (square >> 3)) % 2 }];
  });
  if (rest.length === 0) return true;
  if (rest.length === 1) return rest[0]!.kind === KNIGHT || rest[0]!.kind === BISHOP;
  return rest.every((p) => p.kind === BISHOP && p.color === rest[0]!.color);
}

function drawBy(position: Position, seen: readonly string[]): Outcome {
  if (position.halfmove >= 100) return 'fuenfzig';
  if (insufficientMaterial(position)) return 'material';
  const key = seen[seen.length - 1];
  return seen.filter((other) => other === key).length >= 3 ? 'wiederholung' : 'laeuft';
}

/** Wie steht es, nachdem die andere Seite gezogen hat? */
export function judge(position: Position, seen: readonly string[]): Outcome {
  if (!hasLegalMove(position)) {
    if (!inCheck(position)) return 'patt';
    return position.side === BLACK ? 'matt' : 'verloren';
  }
  return drawBy(position, seen);
}

export function stateFrom(fen: string): State {
  const position = parseFen(fen);
  const seen = [positionKey(position)];
  const outcome = judge(position, seen);
  return { position, seen, moves: [], captured: [], start: lead(position), last: null, outcome };
}

export const positionFor = (seed: number) => POSITIONS[(seed >>> 0) % POSITIONS.length]!;
export const createState = (seed: number) => stateFrom(positionFor(seed));

/** Spielt einen Zug der Seite am Zug; die Stellung davor bleibt unverändert. */
function advance(state: State, move: Move): State {
  const position = copyPosition(state.position);
  const { captured } = makeMove(position, move);
  const seen = [...state.seen, positionKey(position)];
  return {
    ...state,
    position,
    seen,
    captured: captured ? [...state.captured, captured] : state.captured,
    outcome: judge(position, seen),
  };
}

export const isWhiteToMove = (state: State) =>
  state.outcome === 'laeuft' && state.position.side === WHITE;

export interface Choice {
  uci: string;
  from: number;
  to: number;
  /** Figur, zu der ein Bauer wird, sonst 0. */
  promotion: number;
  capture: boolean;
}

/** Alle Züge, die Weiß jetzt spielen darf. */
export function choices(state: State): Choice[] {
  if (!isWhiteToMove(state)) return [];
  const { board } = state.position;
  return legalMoves(state.position).map((move) => ({
    uci: toUci(move),
    from: fromOf(move),
    to: toOf(move),
    promotion: promotionOf(move),
    capture: board[toOf(move)] !== 0 || kindOf(move) === EN_PASSANT,
  }));
}

/** Weiß zieht. Unzulässig oder nicht am Zug: null. Danach ist gegebenenfalls Schwarz dran. */
export function playMove(state: State, uci: string): State | null {
  if (!isWhiteToMove(state)) return null;
  const move = legalMoves(state.position).find((m) => toUci(m) === uci);
  if (move === undefined) return null;
  return advance({ ...state, moves: [...state.moves, uci] }, move);
}

/** Antwort des Gegners. Ist Schwarz nicht am Zug, bleibt der Zustand. */
export function reply(state: State): State {
  if (state.outcome !== 'laeuft' || state.position.side !== BLACK) return state;
  const move = chooseMove(state.position)!;
  const next = { ...advance(state, move), last: { from: fromOf(move), to: toOf(move) } };
  if (next.outcome === 'laeuft' && next.moves.length >= MAX_MOVES) return { ...next, outcome: 'aus' };
  return next;
}

/** Zug und Antwort in einem. */
export function turn(state: State, uci: string): State | null {
  const moved = playMove(state, uci);
  return moved && reply(moved);
}

/** Materialwert einer Farbe (1 Weiß, -1 Schwarz). */
export const material = ({ board }: Position, color: number) =>
  board.reduce((sum, piece) => sum + (piece * color > 0 ? MATERIAL[Math.abs(piece)]! : 0), 0);

const POINTS_PER_PAWN = 20;
const MAX_WITHOUT_MATE = 780;

/** Materialvorsprung von Weiß, negativ bei Rückstand. */
const lead = (position: Position) => material(position, WHITE) - material(position, BLACK);

/** Die Punkte, die es für diesen Stand gibt, wenn jetzt Schluss ist. */
export function points(state: State): number {
  const { position, outcome, moves } = state;
  if (outcome === 'verloren') return 0;
  if (outcome === 'matt') return 1000 + 100 * (MAX_MOVES - moves.length) + material(position, WHITE);
  // Ohne Matt zählt nur, was seit dem Start dazugekommen ist: Sofort beenden bringt nichts.
  const gain = Math.max(0, lead(position) - state.start);
  const value = Math.min(MAX_WITHOUT_MATE, POINTS_PER_PAWN * gain);
  const draw = outcome !== 'laeuft' && outcome !== 'aus';
  return draw ? Math.floor(value / 2) : value;
}

