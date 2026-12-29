/* Ein ganzes Bild: Bühne, Schatten, Aufbau, Schleuder mit Gummi und Geschoss, Zielhilfe. */
import { SLING, FRUITS, type Fruit, type Kind, type Shot } from 'spiele/fallobst';
import { preview } from './aim';
import { PHOTO, screenX, screenY, worldX, type Camera } from './camera';
import type { Images } from './images';
import {
  BACK,
  drawBand,
  drawLeather,
  drawSlingPart,
  FRONT,
  leatherPose,
  type Colors,
  type Pouch,
} from './sling';
import { drawSprite, footprint, type Pose } from './sprites';
import { waitingPlaces } from './waiting';

/** Höhe über dem Tisch, ab der kein Schatten mehr zu sehen ist. */
const SHADOW_REACH = 30;

export interface View {
  items: { kind: Kind; pose: Pose }[];
  /** Frucht im Leder, sonst null (Schuss fliegt oder Schluss). */
  loaded: Fruit | null;
  waiting: readonly Fruit[];
  pouch: Pouch;
  aim: Shot | null;
  /** Bahn des letzten Schusses. */
  trail: readonly { x: number; y: number }[];
}

/**
 * Das Bühnenfoto einmal in Gerätepixeln: Es steht still, und jedes Bild neu zu skalieren kostet
 * auf schwachen Geräten mehr als alles andere zusammen.
 */
export function createBackdrop(
  target: { width: number; height: number },
  ratio: number,
  camera: Camera,
  images: Images,
): HTMLCanvasElement {
  const layer = document.createElement('canvas');
  layer.width = target.width;
  layer.height = target.height;
  const ctx = layer.getContext('2d');
  const { scale } = camera;
  ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx?.drawImage(
    images.buehne,
    screenX(camera, -PHOTO.left),
    camera.table - PHOTO.above * scale,
    PHOTO.width * scale,
    PHOTO.height * scale,
  );
  return layer;
}

/** Kopiert die Bühne Pixel für Pixel. */
function drawStage(ctx: CanvasRenderingContext2D, backdrop: CanvasImageSource) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(backdrop, 0, 0);
  ctx.restore();
}

/** Ein weicher Fleck auf der Tischplatte, Mitte und Maße in cm. */
function blot(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  images: Images,
  { x, width, height, alpha }: { x: number; width: number; height: number; alpha: number },
) {
  const w = width * camera.scale;
  const h = height * camera.scale;
  ctx.globalAlpha = alpha;
  ctx.drawImage(images.schatten, screenX(camera, x) - w / 2, screenY(camera, 0) - h / 2, w, h);
}

/**
 * Schatten unter allem, was dem Tisch nahe ist: ein weiter Hof, der mit der Höhe verblasst, und
 * unter allem, was aufliegt, ein dichter Streifen entlang der Auflage.
 */
function drawShadow(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  images: Images,
  { kind, pose }: View['items'][number],
) {
  const { left, right, bottom, contact } = footprint(kind, pose);
  if (bottom > SHADOW_REACH || bottom < -5) return;
  const near = 1 - Math.max(0, bottom) / SHADOW_REACH;
  const width = right - left;
  const middle = (left + right) / 2;
  const halo = { x: middle, width: width * 1.6, height: Math.min(width, 16) * 0.42, alpha: near };
  blot(ctx, camera, images, halo);
  blot(ctx, camera, images, { ...halo, width: width * 1.3, height: halo.height * 0.7 });
  if (contact && bottom < 0.8) {
    const length = Math.max(contact.right - contact.left, 2) * 1.45;
    const core = { x: (contact.left + contact.right) / 2, width: length, height: 3.2, alpha: 1 };
    for (let i = 0; i < 3; i += 1) blot(ctx, camera, images, core);
  }
  ctx.globalAlpha = 1;
}

function dots(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  points: readonly { x: number; y: number }[],
  radius: number,
  color: string,
) {
  ctx.fillStyle = color;
  for (const { x, y } of points) {
    ctx.beginPath();
    ctx.arc(screenX(camera, x), screenY(camera, y), radius * camera.scale, 0, 2 * Math.PI);
    ctx.fill();
  }
}

/** Matte Punkte mit dunklem Saum: vor dem hellen Zaun und vor dem Grün zu erkennen. */
function drawGuides(ctx: CanvasRenderingContext2D, camera: Camera, colors: Colors, view: View) {
  ctx.globalAlpha = 0.35;
  dots(ctx, camera, view.trail, 0.4, colors.shine);
  if (view.aim && view.loaded) {
    const path = preview(view.loaded, view.aim);
    ctx.globalAlpha = 0.55;
    dots(ctx, camera, path, 0.8, colors.rubber);
    ctx.globalAlpha = 0.95;
    dots(ctx, camera, path, 0.55, colors.shine);
  }
  ctx.globalAlpha = 1;
}

/** Hochkant liegt die Schleuder nah am Rand: Das Leder wird nur so weit gezeichnet, wie Platz ist. */
export function onScreen(pouch: Pouch, edge: number): Pouch {
  const reach = SLING.x - pouch.x;
  const share = reach > 0 ? Math.min(1, Math.max(0, (SLING.x - edge) / reach)) : 1;
  return { x: SLING.x - reach * share, y: SLING.y - (SLING.y - pouch.y) * share };
}

function drawSling(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  images: Images,
  colors: Colors,
  view: View,
) {
  const radius = view.loaded ? FRUITS[view.loaded].radius : 3;
  // Halbe Frucht plus Leder: so viel braucht es links der Mitte.
  const pouch = onScreen(view.pouch, worldX(camera, 0) + radius * 0.85 + 3.6);
  const leather = leatherPose(pouch, radius);
  // Löcher des Leders: hinten das eine, vorn das andere Ende.
  const hole = (side: number) => ({
    x: leather.x - leather.way.y * 2 * side,
    y: leather.y + leather.way.x * 2 * side,
  });
  drawSlingPart(ctx, camera, images, 'hinten');
  drawBand(ctx, camera, colors, BACK, hole(-0.6));
  drawLeather(ctx, camera, images, leather);
  if (view.loaded) {
    drawSprite(ctx, camera, images, view.loaded, { x: pouch.x, y: pouch.y, a: 0 });
  }
  drawBand(ctx, camera, colors, FRONT, hole(0.6));
  drawSlingPart(ctx, camera, images, 'vorn');
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  images: Images,
  colors: Colors,
  view: View,
  backdrop: CanvasImageSource,
): void {
  drawStage(ctx, backdrop);
  const waiting = waitingPlaces(view.waiting, Math.max(0, worldX(camera, 0)));
  for (const item of [...waiting, ...view.items]) drawShadow(ctx, camera, images, item);
  // Die vorderste (nächste) zuletzt, damit sie vorn liegt.
  for (const { kind, pose } of [...waiting].reverse()) drawSprite(ctx, camera, images, kind, pose);
  drawShadow(ctx, camera, images, { kind: 'pfosten', pose: { x: SLING.x, y: 11, a: 0 } });
  for (const { kind, pose } of view.items) drawSprite(ctx, camera, images, kind, pose);
  drawSling(ctx, camera, images, colors, view);
  drawGuides(ctx, camera, colors, view);
}
