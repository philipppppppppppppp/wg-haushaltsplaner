/* Ein Gegenstand aus dem Sprite-Blatt: das nächste Drehbild plus Restdrehung. */
import { centreOf, cornersOf, FRUITS, type Fruit, type Item, type Kind } from 'spiele/fallobst';
import { screenX, screenY, type Camera } from './camera';
import type { Images } from './images';
import masse from './bilder/masse.json';

const sheet = masse.gegenstaende;
/** Zwischen zwei Drehbildern wird in diesem Anteil überblendet, sonst springt das Licht. */
const BLEND_FROM = 0.3;
const BLEND = 0.4;

export interface Pose {
  x: number;
  y: number;
  /** Bogenmaß gegen den Uhrzeigersinn. */
  a: number;
}

/** Welche Drehbilder mit welcher Deckkraft, samt Restdrehung in Grad. */
export function frames(angle: number): { index: number; rest: number; alpha: number }[] {
  const degrees = (angle * 180) / Math.PI;
  const turns = Math.floor(degrees / 45);
  const share = degrees / 45 - turns;
  const weight = Math.min(1, Math.max(0, (share - BLEND_FROM) / BLEND));
  const at = (step: number, alpha: number) => ({
    index: (((turns + step) % 8) + 8) % 8,
    rest: degrees - 45 * (turns + step),
    alpha,
  });
  if (weight === 0) return [at(0, 1)];
  return weight === 1 ? [at(1, 1)] : [at(0, 1), at(1, weight)];
}

const isFruit = (kind: Kind): kind is Fruit => kind in FRUITS;

/** Wo die Bildmitte liegt: Die Physik dreht um den Schwerpunkt, die Drehbilder um die Mitte. */
export function pivot(kind: Kind, pose: Pose) {
  if (isFruit(kind)) return { x: pose.x, y: pose.y };
  const { x, y } = centreOf(kind);
  const c = Math.cos(pose.a);
  const s = Math.sin(pose.a);
  return { x: pose.x - c * x + s * y, y: pose.y - s * x - c * y };
}

/** So viel (cm) ragt jedes Foto ringsum über seinen Umriss: lieber aufliegen als schweben. */
const GROW = 0.15;

/** Streckung entlang der eigenen Achsen. */
export function growth(kind: Kind) {
  const { breite, hoehe } = sheet.teile[kind];
  return { x: 1 + (2 * GROW) / breite, y: 1 + (2 * GROW) / hoehe };
}

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  images: Images,
  kind: Kind,
  pose: Pose,
): void {
  const k = camera.scale / sheet.pxJeCm;
  const middle = pivot(kind, pose);
  const grow = growth(kind);
  for (const { index, rest, alpha } of frames(pose.a)) {
    const frame = sheet.teile[kind].bilder[index]!;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(screenX(camera, middle.x), screenY(camera, middle.y));
    // Gestreckt wird in der Lage des Körpers, gedreht um den Rest zum Drehbild.
    ctx.rotate(-pose.a);
    ctx.scale(grow.x, grow.y);
    ctx.rotate(pose.a - (rest * Math.PI) / 180);
    ctx.drawImage(
      images.gegenstaende,
      frame.x,
      frame.y,
      frame.w,
      frame.h,
      -frame.mx * k,
      -frame.my * k,
      frame.w * k,
      frame.h * k,
    );
    ctx.restore();
  }
}

/** Wie weit ein liegender oder gedrehter Gegenstand reicht, in cm auf dem Tisch. */
export function footprint(kind: Kind, pose: Pose) {
  if (isFruit(kind)) {
    const { radius } = FRUITS[kind];
    return { left: pose.x - radius, right: pose.x + radius, bottom: pose.y - radius, contact: null };
  }
  const c = Math.cos(pose.a);
  const s = Math.sin(pose.a);
  const corners = cornersOf(kind as Item).map((v) => ({
    x: pose.x + c * v.x - s * v.y,
    y: pose.y + s * v.x + c * v.y,
  }));
  const xs = corners.map((v) => v.x);
  const bottom = Math.min(...corners.map((v) => v.y));
  /** Ecken, mit denen er aufliegt. */
  const low = corners.filter((v) => v.y < bottom + 0.6).map((v) => v.x);
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    bottom,
    contact: { left: Math.min(...low), right: Math.max(...low) },
  };
}
