/*
 * Vom Tisch zum Bildschirm. Spielmaße in cm (y nach oben, Tisch bei 0), Schirmmaße in CSS-Pixeln.
 * Die Bühne füllt die Fläche immer ganz: hochkant ist das Spielfeld von 170 cm so breit wie der
 * Schirm, quer füllen 110 cm rund 85 % der Höhe.
 */
import masse from './bilder/masse.json';

const stage = masse.buehne;
/** Bühnenfoto in cm: Breite, Höhe, über dem Tisch, links von x = 0. */
export const PHOTO = {
  width: stage.breite / stage.pxJeCm,
  height: stage.hoehe / stage.pxJeCm,
  above: (stage.hoehe * stage.y0) / stage.pxJeCm,
  left: (stage.breite * stage.x0) / stage.pxJeCm,
};
const FIELD = 170;
const MIDDLE = 85;

export interface Camera {
  width: number;
  height: number;
  /** CSS-Pixel je cm. */
  scale: number;
  /** Zeile der Tischoberseite. */
  table: number;
}

export function createCamera(width: number, height: number): Camera {
  const wide = width > height;
  // Höhe der Tischplatte im Bild: hochkant bleibt darunter Garten, quer soll viel Luft darüber sein.
  const table = height * (wide ? 0.86 : 0.66);
  const wanted = Math.min(width / FIELD, (0.85 * height) / 110);
  const cover = Math.max(
    width / PHOTO.width,
    table / PHOTO.above,
    (height - table) / (PHOTO.height - PHOTO.above),
  );
  return { width, height, scale: Math.max(wanted, cover), table };
}

export const screenX = (camera: Camera, x: number) => camera.width / 2 + (x - MIDDLE) * camera.scale;
export const screenY = (camera: Camera, y: number) => camera.table - y * camera.scale;
export const worldX = (camera: Camera, left: number) =>
  (left - camera.width / 2) / camera.scale + MIDDLE;
