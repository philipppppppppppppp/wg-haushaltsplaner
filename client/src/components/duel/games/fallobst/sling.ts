/*
 * Die Schleuder in zwei Fotos, dazwischen Gummibänder und Leder: hinten Schleuder und Band, dann
 * das Geschoss, vorn Band und Schleuder.
 */
import { SLING } from 'spiele/fallobst';
import { screenX, screenY, type Camera } from './camera';
import type { Images } from './images';
import masse from './bilder/masse.json';

const { schleuder, leder } = masse;
const FOOT = schleuder.x;
const at = (point: { cm: number[] }) => ({ x: FOOT + point.cm[0]!, y: point.cm[1]! });
export const BACK = at(schleuder.befestigungHinten);
export const FRONT = at(schleuder.befestigungVorn);

/** Farben aus tokens.css, einmal gelesen. */
export interface Colors {
  rubber: string;
  shine: string;
}

export interface Pouch {
  x: number;
  y: number;
}

export function drawSlingPart(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  images: Images,
  part: 'hinten' | 'vorn',
): void {
  const k = camera.scale / schleuder.pxJeCm;
  const [fx, fy] = schleuder.fuss.px as [number, number];
  ctx.drawImage(
    images[part],
    screenX(camera, FOOT) - fx * k,
    screenY(camera, 0) - fy * k,
    schleuder.breite * k,
    schleuder.hoehe * k,
  );
}

/** Richtung, in die das Gummi zieht: vom Leder zum Ruhepunkt, in Ruhe nach rechts. */
export function direction({ x, y }: Pouch) {
  const dx = SLING.x - x;
  const dy = SLING.y - y;
  const length = Math.hypot(dx, dy);
  return length < 0.3 ? { x: 1, y: 0, length } : { x: dx / length, y: dy / length, length };
}

/** Ein leicht verjüngtes Band mit feiner Glanzkante, kein Strich. */
export function drawBand(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  colors: Colors,
  from: { x: number; y: number },
  to: { x: number; y: number },
): void {
  const ax = screenX(camera, from.x);
  const ay = screenY(camera, from.y);
  const bx = screenX(camera, to.x);
  const by = screenY(camera, to.y);
  const length = Math.hypot(bx - ax, by - ay) || 1;
  const stretch = Math.min(1, length / camera.scale / 30);
  const wide = camera.scale * (0.75 - 0.2 * stretch);
  const slim = wide * 0.65;
  const nx = -(by - ay) / length;
  const ny = (bx - ax) / length;
  ctx.beginPath();
  ctx.moveTo(ax + nx * wide, ay + ny * wide);
  ctx.lineTo(bx + nx * slim, by + ny * slim);
  ctx.lineTo(bx - nx * slim, by - ny * slim);
  ctx.lineTo(ax - nx * wide, ay - ny * wide);
  ctx.closePath();
  ctx.fillStyle = colors.rubber;
  ctx.fill();
  // Glanz auf der oberen Kante.
  const up = ny > 0 ? -1 : 1;
  ctx.beginPath();
  ctx.moveTo(ax + nx * wide * 0.45 * up, ay + ny * wide * 0.45 * up);
  ctx.lineTo(bx + nx * slim * 0.45 * up, by + ny * slim * 0.45 * up);
  ctx.strokeStyle = colors.shine;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = Math.max(0.6, camera.scale * 0.16);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** Das Leder liegt hinter der Frucht, quer zur Zugrichtung; die Bänder enden an seinen Löchern. */
export function leatherPose(pouch: Pouch, radius: number) {
  const way = direction(pouch);
  const x = pouch.x - way.x * radius * 0.85;
  const y = pouch.y - way.y * radius * 0.85;
  return { x, y, angle: Math.atan2(way.y, way.x) - Math.PI / 2, way };
}

export function drawLeather(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  images: Images,
  pose: { x: number; y: number; angle: number },
): void {
  const k = camera.scale / leder.pxJeCm;
  ctx.save();
  ctx.translate(screenX(camera, pose.x), screenY(camera, pose.y));
  ctx.rotate(-pose.angle);
  ctx.drawImage(
    images.gegenstaende,
    leder.x,
    leder.y,
    leder.w,
    leder.h,
    -leder.mx * k,
    -leder.my * k,
    leder.w * k,
    leder.h * k,
  );
  ctx.restore();
}
