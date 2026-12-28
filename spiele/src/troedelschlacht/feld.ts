/* Das Spielfeld: 18 mal 32 Fächer, unten der Spieler, oben der Rechner, dazwischen die Lücke. */
export const UNIT = 1000;
export const WIDTH = 18 * UNIT;
export const HEIGHT = 32 * UNIT;
/** Die Lücke liegt zwischen diesen beiden Höhen. */
export const GAP_LOW = 15 * UNIT;
export const GAP_HIGH = 17 * UNIT;
export const BRIDGES: readonly [number, number] = [3500, 14500];
export const BRIDGE_HALF = 1500;
export const HALF = UNIT / 2;

export interface Point {
  x: number;
  y: number;
}

/** Abgerundete Wurzel einer Ganzzahl; Math.sqrt rundet überall gleich. */
export const isqrt = (n: number) => Math.floor(Math.sqrt(n));

export const distance = (a: Point, b: Point) =>
  isqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));

export const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

export const inGap = (y: number) => y > GAP_LOW && y < GAP_HIGH;

export const onBridge = (x: number) => BRIDGES.some((bx) => Math.abs(x - bx) <= BRIDGE_HALF);

export const walkable = (p: Point) => !inGap(p.y) || onBridge(p.x);

/** Bahn 0 links, 1 rechts. */
export const laneOf = (x: number) => (x < WIDTH / 2 ? 0 : 1);
