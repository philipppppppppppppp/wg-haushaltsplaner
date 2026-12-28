/* Wohin eine Karte kommt: die gemeinte Stelle oder die nächste erlaubte in der Nähe. */
import { fits, snap, UNIT, type CardId, type Match } from 'spiele/troedelschlacht';

export interface Point {
  x: number;
  y: number;
}

/** Weiter weg wird nicht verschoben. */
const REACH = 2 * UNIT;
const HALF = UNIT / 2;

export function nearestSpot(match: Match, card: CardId, wanted: Point): Point | null {
  const at = { x: snap(wanted.x), y: snap(wanted.y) };
  if (fits(match, 0, card, at)) return at;
  let best: Point | null = null;
  let bestDistance = REACH * REACH + 1;
  const steps = REACH / HALF;
  for (let i = -steps; i <= steps; i++) {
    for (let j = -steps; j <= steps; j++) {
      const spot = { x: at.x + i * HALF, y: at.y + j * HALF };
      const distance = (spot.x - wanted.x) ** 2 + (spot.y - wanted.y) ** 2;
      if (distance < bestDistance && fits(match, 0, card, spot)) [best, bestDistance] = [spot, distance];
    }
  }
  return best;
}
