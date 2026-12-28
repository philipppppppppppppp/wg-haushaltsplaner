/*
 * Zeichnet das Feld: die Bühne auf eine eigene Fläche darunter (nur bei neuer Größe), darüber in
 * jedem Bild Scheiben, Figuren, Uhren, Kugeln und Balken. Jedes Bildchen wird einmal auf die
 * passende Größe gerechnet und danach 1:1 kopiert.
 */
import { CARDS, CLOCKS, DEPLOY_STEPS, UNIT, WIDTH, type Clock, type Figure, type Match } from 'spiele/troedelschlacht';
import type { Point } from './aim';
import { FADE, FLIGHT, NUDGE, RECOIL, SHAKE, TUMBLE, type Animations, type Ghost } from './anim';
import masse from './bilder/masse.json';
import type { Atlas, Images } from './images';
import { imageX, imageY, lift, VIEW, type Layout } from './projection';

/** Grund neben dem Bühnenbild, wie das Pflaster in spiele.css. */
const DARK = '#1d1b18';

interface Sprite {
  x: number;
  y: number;
  w: number;
  h: number;
  fx: number;
  fy: number;
}

export interface Colors {
  own: string;
  other: string;
  /** Schrift der App, für die Zahlen an den Uhren. */
  font: string;
}

export interface Selection {
  card: keyof typeof CARDS;
  /** Wo die Figur erschiene; null ohne Zeiger. */
  at: Point | null;
  /** Noch nicht bezahlbar: gedämpft. */
  poor: boolean;
}

/** Eine nicht bezahlbare Karte rutscht zurück zur Hand. */
export interface Glide {
  card: keyof typeof CARDS;
  from: Point;
  to: Point;
  /** 0 bis 1. */
  p: number;
}

export interface Scene {
  match: Match;
  anim: Animations;
  /** Anteil des laufenden Schritts, 0 bis 1. */
  share: number;
  /** Spielzeit in Sekunden. */
  time: number;
  selection: Selection | null;
  glide: Glide | null;
}

/** Scheibe je Figur: klein für Enten, groß für Uhren. */
const DISC = { enten: 0, elefant: 1, pferd: 1, katze: 1, kanone: 1, falle: 1, wecker: 2, tischuhr: 3 };
const SHAPE = { enten: 'ente', elefant: 'elefant', pferd: 'pferd', katze: 'katze', kanone: 'kanone', falle: 'falle' } as const;

export const spriteOf = (kind: Figure['kind'], dir: number, snapped = false): Sprite =>
  masse.figuren.teile[SHAPE[kind]][kind === 'falle' ? Number(snapped) : dir]!;

export function createPainter(
  floor: CanvasRenderingContext2D,
  ctx: CanvasRenderingContext2D,
  images: Images,
  colors: Colors,
  calm: boolean,
) {
  let layout: Layout = { scale: 1, left: 0, top: 0 };
  /** Geräte-Bildpunkte je CSS-Bildpunkt. */
  let ratio = 1;
  const cache = new Map<string, HTMLCanvasElement>();

  function scaled(atlas: Atlas, r: Sprite, dark = false): HTMLCanvasElement {
    const key = `${atlas}:${r.x}:${r.y}:${dark}`;
    let canvas = cache.get(key);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(r.w * layout.scale));
      canvas.height = Math.max(1, Math.round(r.h * layout.scale));
      const to = canvas.getContext('2d')!;
      to.imageSmoothingQuality = 'high';
      to.drawImage(images[atlas], r.x, r.y, r.w, r.h, 0, 0, canvas.width, canvas.height);
      if (dark) {
        to.globalCompositeOperation = 'source-atop';
        to.fillStyle = 'rgba(12, 14, 15, 0.4)';
        to.fillRect(0, 0, canvas.width, canvas.height);
      }
      cache.set(key, canvas);
    }
    return canvas;
  }

  const sx = (px: number) => layout.left + px * layout.scale;
  const sy = (py: number) => layout.top + py * layout.scale;

  /** Fußpunkt auf der Fläche; `dx`, `dy` in CSS-Bildpunkten. */
  function place(atlas: Atlas, r: Sprite, px: number, py: number, dx = 0, dy = 0, dark = false) {
    ctx.drawImage(
      scaled(atlas, r, dark),
      Math.round(sx(px) - r.fx * layout.scale + dx * ratio),
      Math.round(sy(py) - r.fy * layout.scale + dy * ratio),
    );
  }

  function disc(at: Point, side: number, size: number) {
    const set = side === 0 ? masse.scheiben.teile.spieler : masse.scheiben.teile.gegner;
    place('scheiben', set[size]!, imageX(at.x), imageY(at.y) - lift(at.y));
  }

  /** Höhe, auf der etwas steht: Brett und Scheibe. */
  const stand = (at: Point) => imageY(at.y) - lift(at.y) - masse.hoehen.scheibe;

  /** Stups zum Ziel oder Rückstoß, in CSS-Bildpunkten. */
  function push(anim: Animations, figure: Figure, time: number): [number, number] {
    const { strike } = anim.look(figure);
    if (!strike || calm) return [0, 0];
    const p = (time - strike.at) / (strike.back ? RECOIL : NUDGE);
    if (p < 0 || p >= 1) return [0, 0];
    const reach = Math.sin(Math.PI * p) * (strike.back ? -3 : 4);
    return [strike.dx * reach, -strike.dy * reach];
  }

  function figure(scene: Scene, f: Figure, at: Point) {
    const r = spriteOf(f.kind, scene.anim.look(f).dir);
    const falling = f.deploy > 0 ? (f.deploy - scene.share) / DEPLOY_STEPS : 0;
    const drop = calm ? 0 : -24 * falling * falling;
    const hop =
      f.state === 'walk' && !calm ? -Math.abs(Math.sin((scene.time * 3 + f.id * 0.37) * Math.PI)) * 2.5 : 0;
    const [dx, dy] = push(scene.anim, f, scene.time);
    const px = imageX(at.x);
    const py = stand(at);
    ctx.globalAlpha = f.deploy > 0 ? 0.5 : 1;
    place('schatten', r, px, py, dx, dy);
    place('figuren', r, px, py, dx, dy + hop + drop);
    ctx.globalAlpha = 1;
  }

  /** Umkippen um den Fußpunkt und ausblenden; die Falle schnappt nur zu. */
  function ghost({ figure: f, dir, at, snapped }: Ghost, time: number) {
    const age = time - at;
    if (age >= FADE) return;
    const r = spriteOf(f.kind, dir, snapped);
    const tip = snapped || calm ? 0 : Math.min(1, age / TUMBLE) ** 2 * (f.id % 2 ? 1.4 : -1.4);
    ctx.save();
    ctx.globalAlpha = Math.min(1, (FADE - age) / (FADE - TUMBLE));
    ctx.translate(sx(imageX(f.x)), sy(stand(f)));
    ctx.rotate(tip);
    ctx.drawImage(scaled('figuren', r), -r.fx * layout.scale, -r.fy * layout.scale);
    ctx.restore();
  }

  function clock(scene: Scene, c: Clock) {
    const fallen = c.hp <= 0;
    const age = scene.time - (scene.anim.shaking.get(c.id) ?? -SHAKE);
    const shake = !calm && !fallen && age < SHAKE ? Math.sin(age * 60) * 1.5 : 0;
    // Gefallen: dunkler und ohne Scheibe, damit sie nicht wie eine zweite Uhr aussieht.
    const r = masse.uhren.teile[c.kind][fallen ? 1 : 0]!;
    place('uhren', r, imageX(c.x), stand(c), shake, 0, fallen);
  }

  function bullets(scene: Scene) {
    for (const { from, to, at } of scene.anim.bullets()) {
      const p = (scene.time - at) / FLIGHT;
      if (p < 0 || p >= 1) continue;
      const x = imageX(from.x + (to.x - from.x) * p);
      const y = imageY(from.y + (to.y - from.y) * p) - 40 - Math.sin(Math.PI * p) * 30;
      place('kugel', { x: 0, y: 0, ...masse.kugel }, x, y);
    }
  }

  function bar(x: number, y: number, width: number, share: number, color: string, thick = 4) {
    const height = thick * ratio;
    ctx.fillStyle = 'rgba(12, 14, 15, 0.7)';
    ctx.fillRect(Math.round(x - width / 2) - ratio, Math.round(y) - ratio, width + 2 * ratio, height + 2 * ratio);
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x - width / 2), Math.round(y), width * Math.max(0, share), height);
  }

  function figureBar(scene: Scene, f: Figure, at: Point) {
    const { hp } = CARDS[f.kind];
    if (f.hp >= hp || f.kind === 'falle') return;
    const r = spriteOf(f.kind, scene.anim.look(f).dir);
    const width = Math.max(14 * ratio, (DISC[f.kind] === 0 ? 26 : 36) * layout.scale);
    const color = f.side === 0 ? colors.own : colors.other;
    bar(sx(imageX(at.x)), sy(stand(at) - r.fy) - ratio, width, f.hp / hp, color, 2.5);
  }

  /** Uhren zeigen ihr Leben immer, darunter die Zahl. */
  function clockBar(c: Clock) {
    if (c.hp <= 0) return;
    const x = sx(imageX(c.x));
    const big = c.kind === 'tischuhr';
    const width = Math.max(30 * ratio, (big ? 130 : 90) * layout.scale);
    const y = sy(imageY(c.y) + (big ? 30 : 22));
    bar(x, y, width, c.hp / CLOCKS[c.kind].hp, c.side === 0 ? colors.own : colors.other);
    const size = Math.max(11 * ratio, 22 * layout.scale);
    ctx.font = `700 ${size}px ${colors.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = String(c.hp);
    const wide = (ctx.measureText(text)?.width ?? 0) + size * 0.7;
    const middle = y + 7 * ratio + size * 0.6;
    // Weiche dunkle Unterlage statt einer harten Kontur.
    ctx.fillStyle = 'rgba(12, 14, 15, 0.5)';
    ctx.beginPath();
    ctx.roundRect(x - wide / 2, middle - size * 0.62, wide, size * 1.24, size * 0.62);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(text, x, middle + size * 0.05);
  }

  /** Die Figuren einer Karte als durchscheinende Vorschau. */
  function preview(card: keyof typeof CARDS, spot: Point, alpha: number) {
    ctx.globalAlpha = alpha;
    disc(spot, 0, DISC[card]);
    const r = spriteOf(card, 0);
    for (const [dx, dy] of offsets(card)) {
      const at = { x: spot.x + dx, y: spot.y + dy };
      place('figuren', r, imageX(at.x), stand(at));
    }
    ctx.globalAlpha = 1;
  }

  /** Die eigene Tischhälfte aufhellen und die Vorschau unter den Finger stellen. */
  function table(selection: Selection) {
    ctx.fillStyle = 'rgba(255, 248, 230, 0.2)';
    const top = sy(imageY(15 * UNIT));
    ctx.fillRect(sx(imageX(0)), top, sx(imageX(WIDTH)) - sx(imageX(0)), sy(imageY(0)) - top);
    if (selection.at) preview(selection.card, selection.at, selection.poor ? 0.35 : 0.8);
  }

  function slide({ card, from, to, p }: Glide) {
    // Bei „Bewegung reduzieren“ blendet sie nur an ihrer Stelle aus.
    const way = calm ? 0 : p * p;
    const at = { x: from.x + (to.x - from.x) * way, y: from.y + (to.y - from.y) * way };
    preview(card, at, 0.35 * (1 - p));
  }

  return {
    resize(next: Layout, width: number, height: number, devicePixels: number) {
      layout = next;
      ratio = devicePixels;
      cache.clear();
      floor.fillStyle = DARK;
      floor.fillRect(0, 0, width, height);
      floor.imageSmoothingQuality = 'high';
      drawFloor(floor, images, next);
    },
    paint(scene: Scene) {
      const { match, anim, share } = scene;
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      if (scene.selection) table(scene.selection);
      for (const c of match.clocks) if (c.hp > 0) disc(c, c.side, DISC[c.kind]);
      const placed = match.figures.map((f) => ({ f, at: anim.between(f, share) }));
      for (const { f, at } of placed) {
        ctx.globalAlpha = f.deploy > 0 ? 0.5 : 1;
        disc(at, f.side, DISC[f.kind]);
      }
      ctx.globalAlpha = 1;
      // Von hinten nach vorn.
      const standing = [
        ...match.clocks.map((c) => ({ y: c.y, draw: () => clock(scene, c) })),
        ...placed.map(({ f, at }) => ({ y: at.y, draw: () => figure(scene, f, at) })),
        ...anim.ghosts().map((g) => ({ y: g.figure.y, draw: () => ghost(g, scene.time) })),
      ];
      for (const thing of standing.sort((a, b) => b.y - a.y)) thing.draw();
      bullets(scene);
      if (scene.glide) slide(scene.glide);
      for (const c of match.clocks) clockBar(c);
      for (const { f, at } of placed) figureBar(scene, f, at);
    },
  };
}

/** Wo die Figuren einer Karte um die Stelle stehen. */
function offsets(card: keyof typeof CARDS): [number, number][] {
  const { count, radius } = CARDS[card];
  if (count === 1) return [[0, 0]];
  return [0, 1, 2, 3].map((i) => [(i % 2 === 0 ? -1 : 1) * radius, (i < 2 ? 1 : -1) * radius]);
}

/** Läuft von einer Kante des Bildes nach innen ins Dunkle aus. */
function fade(
  floor: CanvasRenderingContext2D,
  [x, y, w, h]: [number, number, number, number],
  from: [number, number],
  to: [number, number],
) {
  const soft = floor.createLinearGradient(...from, ...to);
  soft.addColorStop(0, DARK);
  soft.addColorStop(1, 'rgba(29, 27, 24, 0)');
  floor.fillStyle = soft;
  floor.fillRect(x, y, w, h);
}

/** Die Bühne; reicht sie nicht bis zum Rand, läuft sie dort weich ins Dunkle aus. */
function drawFloor(floor: CanvasRenderingContext2D, images: Images, { scale, left, top }: Layout) {
  const { breite, hoehe } = masse.buehne;
  const w = breite * scale;
  const h = hoehe * scale;
  const { width, height } = floor.canvas;
  floor.drawImage(images.buehne, left, top, w, h);
  // So breit ist der Rand um das Feld; weiter hinein reicht der Verlauf nicht.
  const side = Math.min(0.12 * w, VIEW.left * scale);
  const end = Math.min(0.12 * h, VIEW.top * scale);
  if (left > 0) fade(floor, [left, top, side, h], [left, 0], [left + side, 0]);
  if (left + w < width) fade(floor, [left + w - side, top, side, h], [left + w, 0], [left + w - side, 0]);
  if (top > 0) fade(floor, [left, top, w, end], [0, top], [0, top + end]);
  if (top + h < height) fade(floor, [left, top + h - end, w, end], [0, top + h], [0, top + h - end]);
}
