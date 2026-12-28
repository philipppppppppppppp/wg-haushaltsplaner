/* Was zu einem Augenblick zu sehen ist, berechnet aus der Fahrt. */
import { FINISH_AT, FINISH_LENGTH, START_LENGTH, type Track } from 'spiele/ueberschlag';
import masse from './bilder/masse.json';

export interface Piece {
  id: string;
  x: number;
  length: number;
}

/** Alle Bretter der Bahn: Start, Teile, Ziel. */
export function piecesOf(track: Track): Piece[] {
  const sizes = masse.bahn.teile as Record<string, { laenge: number }>;
  return [
    { id: 'start', x: 0, length: START_LENGTH },
    ...track.pieces.map(({ id, x }) => ({ id, x, length: sizes[id]!.laenge })),
    { id: 'ziel', x: track.finish - FINISH_AT, length: FINISH_LENGTH },
  ];
}

export interface Ground {
  y: number;
  /** Neigung in rad, links herum. */
  angle: number;
}

/** Die oberste Bahn an der Stelle x, die nicht über `below` liegt; null über einer Lücke. */
export function groundAt(track: Track, x: number, below: number): Ground | null {
  const { segments, columns } = track;
  const column = Math.max(0, Math.min(columns.length - 1, Math.floor(x)));
  let best: Ground | null = null;
  for (let i = columns[column]!; i < segments.length && segments[i]! <= x; i += 4) {
    const [x0, y0, x1, y1] = segments.slice(i, i + 4) as [number, number, number, number];
    if (x1 < x || x1 === x0) continue;
    const y = y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    if (y <= below && (!best || y > best.y)) best = { y, angle: Math.atan2(y1 - y0, x1 - x0) };
  }
  return best;
}

export interface Pose {
  x: number;
  y: number;
  angle: number;
  wheel: number;
}

const mix = (from: number, to: number, t: number) => from + (to - from) * t;

/** Zwischen zwei Physikschritten; der Winkel nimmt den kurzen Weg. */
export function between(from: Pose, to: Pose, t: number): Pose {
  let turn = to.angle - from.angle;
  if (turn > Math.PI) turn -= 2 * Math.PI;
  else if (turn < -Math.PI) turn += 2 * Math.PI;
  return {
    x: mix(from.x, to.x, t),
    y: mix(from.y, to.y, t),
    angle: from.angle + turn * t,
    wheel: mix(from.wheel, to.wheel, t),
  };
}
