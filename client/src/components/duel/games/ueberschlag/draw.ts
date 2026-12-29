/*
 * Zeichnet ein Bild: Zimmer (langsam), Parkett, sichtbare Bahnteile, Schatten des Autos, Körper,
 * Räder. Kanten liegen auf ganzen Pixeln, damit zwischen den Kacheln keine Nähte blitzen.
 */
import masse from './bilder/masse.json';
import type { Camera } from './camera';
import type { Images } from './images';
import type { Ground, Piece, Pose } from './scene';

export interface View extends Pose {
  pieces: readonly Piece[];
  ground: Ground | null;
  /** Versatz des Körpers gegen die Räder in cm. */
  sag: number;
}

/** Zeile im Zimmerfoto, die hinter der Oberkante des Parketts liegt: unter den Möbeln. */
const ROOM_FLOOR = 780;
/** Spalte im Zimmerfoto, die beim Start in der Mitte steht: Tür, Sofa und Fenster. */
const ROOM_MIDDLE = 950;
const PARALLAX = 0.1;
/** Parkett beginnt so viele cm unter der Bahnlinie (voll deckend). */
const FLOOR_AT = 4;
/** So viele cm blendet das Parkettbild oben ein. */
const FADE = 7;
/** Ab diesem Anteil seiner Höhe deckt das Parkettbild ganz (etwas Luft für das Glätten). */
const SOLID_FROM = 0.12;
/**
 * So viele Bildpunkte Bahnteile werden höchstens im Voraus gehalten. Reicht am Tablet für zwei
 * Teile; sichtbare bleiben immer.
 */
const PIECE_BUDGET = 7_500_000;
/** Größere Teile werden nie vorskaliert: am Tablet nur das lange Ziel. */
const PIECE_MAX = 4_000_000;
const TURN = 2 * Math.PI;

const mod = (value: number, size: number) => ((value % size) + size) % size;

interface Layer {
  width: number;
  height: number;
  /** Ohne Durchsicht: Der Browser kopiert, statt jeden Bildpunkt zu mischen. */
  opaque?: boolean;
  /** Ab dieser Zeile des vorskalierten Bilds. */
  from?: number;
  /** So viele Zeilen ab dort. Sonst alle. */
  rows?: number;
  quality?: ImageSmoothingQuality;
}

function prescale(source: CanvasImageSource, layer: Layer) {
  const { width, height, opaque = false, from = 0, rows = height - from, quality = 'high' } = layer;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = rows;
  const ctx = canvas.getContext('2d', { alpha: !opaque });
  if (ctx) {
    ctx.imageSmoothingQuality = quality;
    ctx.drawImage(source, 0, -from, width, height);
  }
  return canvas;
}

/** Vorskaliert, damit je Bild nur noch kopiert wird. */
function createCache() {
  const made = new Map<string, { key: string; canvas: HTMLCanvasElement }>();
  const find = (name: string, { width, height }: Layer) => {
    const entry = made.get(name);
    return entry?.key === `${width}x${height}` ? entry.canvas : undefined;
  };
  // Breite 0 gibt den Speicher sofort frei, nicht erst beim nächsten Aufräumen des Browsers.
  const drop = (name: string) => {
    const entry = made.get(name);
    if (entry) entry.canvas.width = 0;
    made.delete(name);
  };
  return {
    find,
    get(name: string, source: CanvasImageSource, layer: Layer) {
      const ready = find(name, layer);
      if (ready) return ready;
      drop(name);
      const canvas = prescale(source, layer);
      made.set(name, { key: `${layer.width}x${layer.height}`, canvas });
      return canvas;
    },
    /** Verwirft alle Bahnteile, die nicht in `wanted` stehen. */
    keepPieces(wanted: ReadonlySet<string>) {
      for (const name of made.keys()) {
        if (name.startsWith('bahn-') && !wanted.has(name)) drop(name);
      }
    },
    clear() {
      for (const name of made.keys()) drop(name);
    },
  };
}

type Cache = ReturnType<typeof createCache>;

interface Frame {
  ctx: CanvasRenderingContext2D;
  camera: Camera;
  images: Images;
  /** Linke Bildkante in ganzen Pixeln. */
  left: number;
  /** Zeile der Bahnhöhe 0. */
  row: number;
  calm: boolean;
}

function room({ ctx, camera, images, left, row, calm }: Frame, cache: Cache) {
  const floor = camera.row + FLOOR_AT * camera.scale;
  const zoom = Math.max(floor / ROOM_FLOOR, camera.height / masse.raum.hoehe);
  const width = Math.round(masse.raum.breite * zoom);
  const height = Math.round(masse.raum.hoehe * zoom);
  const image = cache.get('raum', images.raum!, { width, height, opaque: true });
  const top = Math.min(
    0,
    Math.round(floor - ROOM_FLOOR * zoom + (calm ? 0 : camera.lift * camera.scale * PARALLAX)),
  );
  const moved = calm ? 0 : left * PARALLAX;
  const start = ROOM_MIDDLE * zoom - camera.width / 2 + moved;
  // Nur bis dorthin, wo das Parkett deckt: Das spart je Bild gut ein Drittel der Fläche.
  const covered = row - (masse.boden.yOben - FADE) * camera.scale;
  const shown = Math.max(1, Math.min(height, Math.ceil(covered - top)));
  for (let x = -Math.round(mod(start, width)); x < camera.width; x += width) {
    ctx.drawImage(image, 0, 0, width, shown, x, top, width, shown);
  }
}

function floorboards({ ctx, camera, images, left, row }: Frame, cache: Cache) {
  const { boden } = masse;
  const width = Math.round((boden.breite / boden.pxJeCm) * camera.scale);
  const height = Math.round((boden.hoehe / boden.pxJeCm) * camera.scale);
  const top = Math.round(row - boden.yOben * camera.scale);
  // Nur der obere Rand blendet ein, darunter deckt das Parkett.
  const solid = Math.ceil(height * SOLID_FROM);
  const fade = cache.get('boden-rand', images.boden!, { width, height, rows: solid });
  const floor = cache.get('boden', images.boden!, { width, height, opaque: true, from: solid });
  for (let x = -mod(left, width); x < camera.width; x += width) {
    ctx.drawImage(fade, 0, 0, width, solid, x, top, width, solid);
    ctx.drawImage(floor, x, top + solid);
  }
}

/**
 * Sichtbare Bahnteile und, soweit Platz ist, das nächste bleiben vorskaliert. Je Bild entsteht
 * höchstens eines neu, damit nichts ruckelt; bis dahin wird direkt aus dem Foto gezeichnet.
 */
function track({ ctx, camera, images, left, row }: Frame, pieces: readonly Piece[], cache: Cache) {
  const { yOben, yUnten } = masse.bahn;
  const top = Math.round(row - yOben * camera.scale);
  const height = Math.round((yOben - yUnten) * camera.scale);
  const wanted = new Set<string>();
  let spare = true;
  let held = 0;
  for (const piece of pieces) {
    const start = Math.round(piece.x * camera.scale);
    const width = Math.round((piece.x + piece.length) * camera.scale) - start;
    const from = start - left;
    if (from + width <= 0) continue;
    const name = `bahn-${piece.id}`;
    // Je nach Lage ist ein Teil einen Pixel breiter oder schmaler: je Breite ein eigenes Bild.
    const slot = `${name}-${width - Math.round(piece.length * camera.scale)}`;
    const layer: Layer = { width, height, quality: 'low' };
    const ahead = from >= camera.width;
    held += width * height;
    // Das erste Teil rechts außerhalb ist nur vorbereitet, danach kommt nichts mehr.
    if (ahead && held > PIECE_BUDGET) break;
    let image = cache.find(slot, layer);
    if (!image && spare && width * height <= PIECE_MAX) {
      image = cache.get(slot, images[name]!, layer);
      spare = false;
    }
    wanted.add(slot);
    if (ahead) break;
    if (image) ctx.drawImage(image, from, top);
    else ctx.drawImage(images[name]!, from, top, width, height);
  }
  cache.keepPieces(wanted);
}

function shadow({ ctx, camera, images, left, row }: Frame, view: View) {
  const { ground } = view;
  if (!ground) return;
  const height = Math.max(0, view.y - ground.y - masse.raeder.radius);
  const width = masse.schatten.breiteCm * camera.scale;
  const tall = masse.schatten.hoeheCm * camera.scale;
  ctx.save();
  ctx.globalAlpha = Math.max(0.15, 1 - height / 30);
  ctx.translate(view.x * camera.scale - left, row - ground.y * camera.scale);
  ctx.rotate(-ground.angle);
  ctx.drawImage(images.schatten!, -width / 2, -tall / 2, width, tall);
  ctx.restore();
}

interface Sheet {
  image: CanvasImageSource;
  size: number;
  columns: number;
  count: number;
  /** Kantenlänge auf dem Schirm. */
  side: number;
}

/** Ein Drehbild um (x, y), zusätzlich um `rest` rad links herum gedreht. */
function turned(ctx: CanvasRenderingContext2D, sheet: Sheet, index: number, x: number, y: number, rest: number) {
  const i = mod(index, sheet.count);
  const { size, columns, side } = sheet;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-rest);
  ctx.drawImage(
    sheet.image,
    (i % columns) * size,
    Math.floor(i / columns) * size,
    size,
    size,
    -side / 2,
    -side / 2,
    side,
    side,
  );
  ctx.restore();
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Zwischen zwei Drehbildern weich überblenden, damit das Licht nicht springt. */
function body({ ctx, camera, images, left, row }: Frame, view: View) {
  const { auto } = masse;
  const sheet: Sheet = {
    image: images.auto!,
    size: auto.bildBreite,
    columns: auto.spalten,
    count: auto.anzahl,
    side: (auto.bildBreite / auto.pxJeCm) * camera.scale,
  };
  const x = (view.x - Math.sin(view.angle) * view.sag) * camera.scale - left;
  const y = row - (view.y + Math.cos(view.angle) * view.sag) * camera.scale;
  const step = TURN / auto.anzahl;
  const at = mod(view.angle, TURN) / step;
  const index = Math.floor(at);
  const share = smooth(Math.max(0, Math.min(1, (at - index - 0.3) / 0.4)));
  if (share < 1) turned(ctx, sheet, index, x, y, (at - index) * step);
  if (share > 0) {
    ctx.globalAlpha = share;
    turned(ctx, sheet, index + 1, x, y, (at - index - 1) * step);
    ctx.globalAlpha = 1;
  }
}

function wheels({ ctx, camera, images, left, row }: Frame, view: View) {
  const { raeder } = masse;
  const sheet: Sheet = {
    image: images.raeder!,
    size: raeder.bildBreite,
    columns: raeder.spalten,
    count: raeder.anzahl,
    side: (raeder.bildBreite / raeder.pxJeCm) * camera.scale,
  };
  const step = TURN / raeder.anzahl;
  raeder.achsen.forEach(([along], i) => {
    const x = (view.x + Math.cos(view.angle) * along!) * camera.scale - left;
    const y = row - (view.y + Math.sin(view.angle) * along!) * camera.scale;
    // Vorwärts rollen dreht im Uhrzeigersinn; die Räder stehen nicht im Gleichschritt.
    const at = mod(i * 2.6 - view.wheel, TURN) / step;
    turned(ctx, sheet, Math.round(at), x, y, (at - Math.round(at)) * step);
  });
}

export function createPainter(ctx: CanvasRenderingContext2D, images: Images, calm: boolean) {
  const cache = createCache();
  const paint = (camera: Camera, view: View) => {
    const left = Math.round(camera.left * camera.scale);
    const row = Math.round(camera.row + camera.lift * camera.scale);
    const frame: Frame = { ctx, camera, images, left, row, calm };
    // Je Bild reicht einfaches Glätten; fein gerechnet ist nur das einmalige Vorskalieren.
    ctx.imageSmoothingQuality = 'low';
    room(frame, cache);
    floorboards(frame, cache);
    track(frame, view.pieces, cache);
    shadow(frame, view);
    body(frame, view);
    wheels(frame, view);
  };
  /** `clear` gibt alles Vorskalierte frei: bei neuer Größe und beim Schließen. */
  return Object.assign(paint, { clear: cache.clear });
}
