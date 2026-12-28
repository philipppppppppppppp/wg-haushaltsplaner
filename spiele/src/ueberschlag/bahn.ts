/*
 * Die ganze Bahn einer Fahrt: Teile hintereinander, als Strecken nach x sortiert. Die Linien
 * laufen immer nach rechts, deshalb genügt ein Verzeichnis je Zentimeter.
 */
import { createRng } from '../lib/index.js';
import { PIECE_LENGTH, PIECES, type Point, type TrackPiece } from './strecken.js';

/** Gerade vor dem ersten Teil. */
export const START_LENGTH = 60;
/** Gerades Zielstück; die Ziellinie liegt FINISH_AT hinter seinem Anfang. */
export const FINISH_LENGTH = 160;
export const FINISH_AT = 60;
export const PIECES_PER_RIDE = 26;

export interface Placed {
  id: string;
  /** Linke Kante in cm. */
  x: number;
}

export interface Track {
  pieces: readonly Placed[];
  finish: number;
  length: number;
  /** Strecken als x0, y0, x1, y1 hintereinander. */
  segments: readonly number[];
  /** Je Zentimeter die erste Strecke, die nicht links davon endet. */
  columns: readonly number[];
}

const byId = new Map(PIECES.map((piece) => [piece.id, piece]));

/** Welche Schwere an welcher Stelle vorkommt: leichte zuerst. */
function levels(index: number): readonly number[] {
  if (index < 5) return [1];
  if (index < 14) return [1, 2, 2];
  return [2, 3, 3];
}

/** Die Teile zur Startzahl, nie zweimal dasselbe hintereinander. */
export function layout(seed: number): string[] {
  const rng = createRng(seed);
  const ids: string[] = [];
  for (let i = 0; i < PIECES_PER_RIDE; i += 1) {
    const wanted = levels(i);
    const schwere = wanted[rng.below(wanted.length)]!;
    const pool = PIECES.filter((p) => p.schwere === schwere && p.id !== ids[i - 1]);
    ids.push(pool[rng.below(pool.length)]!.id);
  }
  return ids;
}

const straight = (length: number): Point[] =>
  Array.from({ length: length / 2 + 1 }, (_, i) => [2 * i, 0] as const);

function addLine(segments: number[], points: readonly Point[], offset: number) {
  for (let i = 1; i < points.length; i += 1) {
    const [x0, y0] = points[i - 1]!;
    const [x1, y1] = points[i]!;
    segments.push(x0 + offset, y0, x1 + offset, y1);
  }
}

function columnsOf(segments: readonly number[], length: number): number[] {
  const columns: number[] = [];
  let first = 0;
  for (let x = 0; x <= length; x += 1) {
    while (first < segments.length && segments[first + 2]! < x) first += 4;
    columns.push(first);
  }
  return columns;
}

export function buildTrack(ids: readonly string[]): Track {
  const segments: number[] = [];
  const pieces: Placed[] = [];
  addLine(segments, straight(START_LENGTH), 0);
  let x = START_LENGTH;
  for (const id of ids) {
    const piece: TrackPiece = byId.get(id)!;
    for (const points of piece.linien) addLine(segments, points, x);
    pieces.push({ id, x });
    x += PIECE_LENGTH;
  }
  addLine(segments, straight(FINISH_LENGTH), x);
  const length = x + FINISH_LENGTH;
  return { pieces, finish: x + FINISH_AT, length, segments, columns: columnsOf(segments, length) };
}

export interface Near {
  /** Abstand vom Punkt zur Bahn; Infinity, wenn nichts in Reichweite ist. */
  distance: number;
  /** Einheitsvektor von der Bahn zum Punkt. */
  nx: number;
  ny: number;
}

/** Nächster Punkt der Bahn im Umkreis `reach` um (x, y). */
export function nearest(track: Track, x: number, y: number, reach: number): Near {
  const { segments, columns } = track;
  const column = Math.max(0, Math.min(columns.length - 1, Math.floor(x - reach)));
  let best = reach * reach;
  let dx = 0;
  let dy = 0;
  let found = false;
  for (let i = columns[column]!; i < segments.length && segments[i]! <= x + reach; i += 4) {
    const ax = segments[i]!;
    const ay = segments[i + 1]!;
    const ex = segments[i + 2]! - ax;
    const ey = segments[i + 3]! - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
    const px = x - ax - t * ex;
    const py = y - ay - t * ey;
    const square = px * px + py * py;
    if (square < best) {
      best = square;
      dx = px;
      dy = py;
      found = true;
    }
  }
  if (!found) return { distance: Infinity, nx: 0, ny: 1 };
  const distance = Math.sqrt(best);
  if (distance === 0) return { distance, nx: 0, ny: 1 };
  return { distance, nx: dx / distance, ny: dy / distance };
}
