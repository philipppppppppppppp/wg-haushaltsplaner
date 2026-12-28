/*
 * Vom Feld (Einheiten, 1000 je Fach, y = 0 beim Spieler) zum Bühnenbild (Bildpunkte nach
 * masse.json) und auf die Zeichenfläche.
 */
import { UNIT } from 'spiele/troedelschlacht';
import masse from './bilder/masse.json';

const { pxJeFach, pxJeFachTiefe } = masse.massstab;
const { x0, y0 } = masse.buehne;

/** Was immer zu sehen ist: das Feld, ein halbes Fach Rand und oben Platz für die Balken. */
export const VIEW = { left: 616, right: 1384, top: 140, bottom: 1240 };

export const imageX = (x: number) => x0 + (x / UNIT) * pxJeFach;
export const imageY = (y: number) => y0 - (y / UNIT) * pxJeFachTiefe;

/** Auf dem Brett über der Lücke steht alles ein wenig höher. */
export const lift = (y: number) =>
  y > 14.2 * UNIT && y < 17.8 * UNIT ? masse.hoehen.brett : 0;

export interface Layout {
  /** Bildpunkte der Zeichenfläche je Bildpunkt der Bühne. */
  scale: number;
  /** Wo die linke obere Ecke der Bühne auf der Fläche liegt. */
  left: number;
  top: number;
}

/** So groß wie möglich, das Feld mittig. */
export function layoutFor(width: number, height: number): Layout {
  const w = VIEW.right - VIEW.left;
  const h = VIEW.bottom - VIEW.top;
  const scale = Math.max(0.01, Math.min(width / w, height / h));
  return {
    scale,
    left: width / 2 - ((VIEW.left + VIEW.right) / 2) * scale,
    top: height / 2 - ((VIEW.top + VIEW.bottom) / 2) * scale,
  };
}

/** Von der Zeichenfläche zurück aufs Feld. */
export function fieldAt(layout: Layout, x: number, y: number) {
  const px = (x - layout.left) / layout.scale;
  const py = (y - layout.top) / layout.scale;
  return { x: ((px - x0) / pxJeFach) * UNIT, y: ((y0 - py) / pxJeFachTiefe) * UNIT };
}
