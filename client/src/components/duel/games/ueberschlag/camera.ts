/*
 * Von der Bahn zum Bildschirm. Spielmaße in cm (y nach oben, Bahn flach bei 0), Schirmmaße in
 * Gerätepixeln. Die Kamera folgt waagrecht genau, schaut bei Tempo etwas voraus und hebt sich
 * nur bei hohen Sprüngen.
 */
import { DRIVE_SPEED } from 'spiele/ueberschlag';

/** Sichtbare Bahn in cm: hochkant, quer. Quer mindestens MIN_HEIGHT cm hoch. */
const NARROW = 65;
const WIDE = 120;
const MIN_HEIGHT = 46;
/** Platz des Autos im Stand, Anteil der Breite. */
const CAR_AT = 0.3;
/** Vorausschau bei vollem Tempo, Anteil der Breite. */
const LEAD = 0.08;
/** Hochkant: Boden der Klötze in cm unter der Bahn und Anteil der Höhe, der darunter bleibt. */
const BLOCKS = 11;
const BELOW = 0.2;

export interface Camera {
  width: number;
  height: number;
  /** Pixel je cm. */
  scale: number;
  /** Zeile der Bahnhöhe 0, solange die Kamera unten ist. */
  row: number;
  /** Linke Bildkante in cm. */
  left: number;
  lead: number;
  lift: number;
}

export function createCamera(width: number, height: number): Camera {
  const narrow = height > width;
  const scale = narrow ? width / NARROW : Math.min(width / WIDE, height / MIN_HEIGHT);
  const row = Math.round(narrow ? height * (1 - BELOW) - BLOCKS * scale : height * 0.68);
  return { width, height, scale: scale || 1, row, left: 0, lead: 0, lift: 0 };
}

export interface Target {
  x: number;
  y: number;
  /** Waagrechtes Tempo in cm/s. */
  speed: number;
}

/** `passed` null: sofort an die Stelle springen. `calm` („Bewegung reduzieren“): ohne Vorausschau. */
export function follow(camera: Camera, car: Target, passed: number | null, calm: boolean) {
  const view = camera.width / camera.scale;
  const lead = calm ? 0 : Math.max(0, Math.min(1, car.speed / DRIVE_SPEED)) * LEAD * view;
  const lift = Math.max(0, car.y - (camera.row / camera.scale) * 0.65);
  const share = (rate: number) => (passed === null ? 1 : 1 - Math.exp(-passed * rate));
  camera.lead += (lead - camera.lead) * share(2.5);
  camera.lift += (lift - camera.lift) * share(6);
  camera.left = car.x - view * CAR_AT + camera.lead;
}
