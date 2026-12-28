/*
 * Maße aus bilder/masse.json. Alles in Anteilen, damit es in jeder Größe passt.
 * Ein „Feld“ ist Fach samt Steg (raster); der Stein sitzt mittig darin.
 */
import type { CSSProperties } from 'react';
import masse from './bilder/masse.json';

const { ursprung, fach, raster } = masse.kasten;
const { rand } = masse.steine;

export const RASTER = raster;
/** Linke (und obere) Kante des ersten Felds im Bild des Kastens. */
export const ORIGIN = ursprung[0]! - (raster - fach) / 2;

export const MATERIAL_NAMES = masse.steine.zeilen;

const VARIANTS = 3;
const FILL = fach / raster;

/** Fläche, in der Steine liegen: erstes Feld und Feldgröße als Anteil der Fläche. */
export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const BOARD: Area = { x: ORIGIN, y: ORIGIN, width: RASTER, height: RASTER };

/** Fläche eines Teils: genau so viele Felder, wie es breit und hoch ist. */
export const pieceArea = (columns: number, rows: number): Area => ({
  x: 0,
  y: 0,
  width: 1 / columns,
  height: 1 / rows,
});

const percent = (value: number) => `${(value * 100).toFixed(4)}%`;

const side = 1 + rand.links + rand.rechts;
const high = 1 + rand.oben + rand.unten;

/** Schneidet im Stein-Bild den gerenderten Schatten weg (Vorschau im Kasten). */
export const STONE_CORE = `inset(${percent(rand.oben / high)} ${percent(rand.rechts / side)} ${percent(
  rand.unten / high,
)} ${percent(rand.links / side)} round 8%)`;

/** Bild und Lage eines Steins; der Rand des Bildes (Schatten) ragt über das Fach hinaus. */
export function stoneStyle(area: Area, column: number, row: number, material: number) {
  const variant = (column * 5 + row * 3) % VARIANTS;
  // Fest je Feld und unter einem Grad: Von Hand gelegt liegt nichts ganz gerade.
  const turn = (((column * 7 + row * 13) % 9) - 4) * 0.2;
  const inset = (1 - FILL) / 2;
  return {
    left: percent(area.x + (column + inset - rand.links * FILL) * area.width),
    top: percent(area.y + (row + inset - rand.oben * FILL) * area.height),
    width: percent(FILL * (1 + rand.links + rand.rechts) * area.width),
    backgroundPosition: `${variant * 50}% ${material * 20}%`,
    transform: `rotate(${turn.toFixed(1)}deg)`,
  } satisfies CSSProperties;
}
