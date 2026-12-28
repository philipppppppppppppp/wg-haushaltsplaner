/* Zielen: aus einem Zug wird ein Schuss, und aus dem Schuss die Lage des Leders und die Bahn. */
import { GRAVITY, launch, MAX_ANGLE, MAX_POWER, MIN_ANGLE, SLING } from 'spiele/fallobst';
import type { Fruit, Shot } from 'spiele/fallobst';

/** So weit (cm) wird das Gummi bei voller Kraft gezeichnet. */
export const FULL_PULL = 18;
/** Darunter zählt es als Loslassen ohne Schuss. */
export const MIN_POWER = 8;
/** Kürzere Züge (Bildschirmpixel) sind ein Wackler beim Antippen: kein Schuss, keine Bahn. */
export const MIN_DRAG = 20;
/** Zugweg (Pixel) bis zur vollen Kraft: am Handy, am PC und mindestens. */
const FULL_DRAG = { phone: 110, wide: 160, least: 60 };
/** So lang (cm) ist die gezeigte Flugbahn. */
export const PREVIEW = 40;
const DOT_EVERY = 4;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Zugweg bis zur vollen Kraft, `room` ist der Platz links vom Ansatz: Auch nah am Rand soll der
 * Zug bis zum Rand voll reichen.
 */
export const fullDrag = (width: number, room: number) =>
  clamp(room, FULL_DRAG.least, width < 600 ? FULL_DRAG.phone : FULL_DRAG.wide);

/** Zug um (dx, dy) Pixel vom Ansatz, y nach oben: Geschossen wird in die Gegenrichtung. */
export function aimFromDrag(dx: number, dy: number, full: number): Shot | null {
  const length = Math.hypot(dx, dy);
  if (length < MIN_DRAG) return null;
  // „|| 0“: aus -0 wird 0.
  let angle = Math.round((Math.atan2(-dy, -dx) * 1800) / Math.PI) || 0;
  // Nach links unten gezogen wäre der Winkel negativ weit weg: an die nähere Grenze.
  if (angle < -900) angle += 3600;
  return {
    angle: clamp(angle, MIN_ANGLE, MAX_ANGLE),
    power: clamp(Math.round((length / full) * MAX_POWER), 0, MAX_POWER),
  };
}

const STEPS: Record<string, readonly [number, number]> = {
  ArrowUp: [10, 0],
  ArrowDown: [-10, 0],
  ArrowRight: [0, 2],
  ArrowLeft: [0, -2],
};

/** Pfeiltaste: hoch und runter ändert den Winkel um 1 Grad, links und rechts die Kraft. */
export function aimByKey(shot: Shot, key: string): Shot | null {
  const step = STEPS[key];
  if (!step) return null;
  return {
    angle: clamp(shot.angle + step[0], MIN_ANGLE, MAX_ANGLE),
    power: clamp(shot.power + step[1], 0, MAX_POWER),
  };
}

/** Wo die Frucht im gespannten Leder liegt. */
export function pouchFor(shot: Shot | null) {
  if (!shot) return { x: SLING.x, y: SLING.y };
  const radians = (shot.angle * Math.PI) / 1800;
  const pull = (shot.power / MAX_POWER) * FULL_PULL;
  return { x: SLING.x - pull * Math.cos(radians), y: SLING.y - pull * Math.sin(radians) };
}

export const describeAim = ({ angle, power }: Shot) =>
  `Winkel ${Math.round(angle / 10)} Grad, Kraft ${power}`;

/** Die ersten 40 cm der Flugbahn als Punkte. */
export function preview(fruit: Fruit, shot: Shot): { x: number; y: number }[] {
  const { vx, vy } = launch(fruit, shot);
  const dots: { x: number; y: number }[] = [];
  let { x, y } = SLING;
  let length = 0;
  let next = DOT_EVERY * 1.5;
  for (let i = 1; length < PREVIEW && i < 200; i += 1) {
    const t = i / 400;
    const nx = SLING.x + vx * t;
    const ny = SLING.y + vy * t - (GRAVITY / 2) * t * t;
    length += Math.hypot(nx - x, ny - y);
    x = nx;
    y = ny;
    if (length >= next) {
      dots.push({ x, y });
      next += DOT_EVERY;
    }
  }
  return dots;
}
