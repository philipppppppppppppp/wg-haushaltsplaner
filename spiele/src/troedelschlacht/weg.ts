/* Laufen: über die Brücke, um Uhren herum, auseinanderschieben, nie in die Lücke. */
import { CARDS } from './karten.js';
import {
  BRIDGE_HALF,
  BRIDGES,
  clamp,
  distance,
  GAP_HIGH,
  GAP_LOW,
  HEIGHT,
  inGap,
  isqrt,
  WIDTH,
  type Point,
} from './feld.js';
import { radiusOf, type Clock, type Figure, type Match } from './state.js';

/** Kommt eine Figur in so vielen Schritten (1,5 s) kaum voran, schiebt sie sich durch. */
const PATIENCE = 30;
const PROGRESS = 1000;
const SHOVE = 60;
/** So lange nach dem letzten Hindernis (1 s) gilt die gewählte Ausweichseite noch. */
const KEEP = 20;

const shoving = (match: Match, figure: Figure) => figure.shoveUntil > match.step;

const zone = (y: number) => (y <= GAP_LOW ? 0 : y >= GAP_HIGH ? 2 : 1);

/** Die Brücke mit dem kürzeren Umweg. */
function bridgeFor(from: Point, to: Point): number {
  const detour = (bx: number) => Math.abs(from.x - bx) + Math.abs(to.x - bx);
  return detour(BRIDGES[0]) <= detour(BRIDGES[1]) ? BRIDGES[0] : BRIDGES[1];
}

/** Der nächste Zwischenpunkt auf dem Weg zum Ziel. */
export function waypoint(figure: Figure, target: Point): Point {
  const from = zone(figure.y);
  const to = zone(target.y);
  if (from === to) return target;
  const up = to > from;
  const radius = radiusOf(figure);
  const bx = bridgeFor(figure, target);
  const x = clamp(figure.x, bx - BRIDGE_HALF + radius, bx + BRIDGE_HALF - radius);
  if (from !== 1 && x !== figure.x) return { x, y: up ? GAP_LOW - 100 : GAP_HIGH + 100 };
  return { x, y: up ? GAP_HIGH + 200 : GAP_LOW - 200 };
}

/** Was nicht ausweicht: stehende Uhren und Kanonen, außer dem Ziel selbst. */
function obstacle(
  match: Match,
  figure: Figure,
  targetId: number,
  blocks: (o: Clock | Figure) => boolean,
): Clock | Figure | undefined {
  const open = (o: Clock | Figure) =>
    o.hp > 0 && o.id !== targetId && o.id !== figure.id && blocks(o);
  const clock = match.clocks.find(open);
  if (clock || shoving(match, figure)) return clock;
  return match.figures.find((f) => f.kind === 'kanone' && open(f));
}

/** Auf welcher Seite es kürzer am Hindernis vorbeigeht. */
function sideOf(figure: Figure, obstacle: Point, dx: number, dy: number): number {
  const across = (obstacle.x - figure.x) * dy - (obstacle.y - figure.y) * dx;
  if (across !== 0) return across > 0 ? -1 : 1;
  // Liegt es genau voraus, weicht die Figur zur Feldmitte aus.
  return (figure.x < WIDTH / 2 ? 1 : -1) * (dy > 0 ? 1 : -1);
}

/** Steht etwas Festes im Weg, geht es am Rand vorbei. */
function around(match: Match, figure: Figure, goal: Point, targetId: number): Point {
  const dx = goal.x - figure.x;
  const dy = goal.y - figure.y;
  const length = isqrt(dx * dx + dy * dy) || 1;
  const blocks = (o: Clock | Figure) => {
    const along = Math.trunc(((o.x - figure.x) * dx + (o.y - figure.y) * dy) / length);
    const across = Math.trunc(((o.x - figure.x) * dy - (o.y - figure.y) * dx) / length);
    const room = radiusOf(o) + radiusOf(figure);
    return along > 0 && along < length + room && Math.abs(across) < room;
  };
  const clock = obstacle(match, figure, targetId, blocks);
  if (!clock) return goal;
  // Die einmal gewählte Seite bleibt, bis eine Weile nichts mehr im Weg stand: Sonst springt die
  // Figur zwischen zwei Seiten oder zwei Hindernissen hin und her.
  if (figure.turn === 0 || match.step - figure.turnAt > KEEP) figure.turn = sideOf(figure, clock, dx, dy);
  figure.turnAt = match.step;
  const room = radiusOf(clock) + radiusOf(figure);
  const beside = (turn: number, gap: number): Point => ({
    x: clock.x + Math.trunc((turn * dy * gap) / length),
    y: clock.y - Math.trunc((turn * dx * gap) / length),
  });
  // Passt sie auf dieser Seite nicht zwischen Hindernis und Tischkante, geht sie andersherum.
  if (!onTable(beside(figure.turn, room), radiusOf(figure))) figure.turn = -figure.turn;
  return beside(figure.turn, room + 300);
}

const onTable = ({ x, y }: Point, radius: number) =>
  x >= radius && x <= WIDTH - radius && y >= radius && y <= HEIGHT - radius;

export function face(figure: Figure, to: Point): void {
  const length = distance(figure, to);
  if (length === 0) return;
  figure.faceX = Math.trunc(((to.x - figure.x) * 1000) / length);
  figure.faceY = Math.trunc(((to.y - figure.y) * 1000) / length);
}

/**
 * Verlässt eine laufende Figur 1,5 s lang den Umkreis ihres Ankers nicht, zählen für sie kurz nur
 * noch kämpfende Gegner und Uhren als Hindernis, und die Ausweichseite wird neu gewählt.
 */
function patience(match: Match, figure: Figure): void {
  const fresh = figure.walkedAt !== match.step - 1;
  figure.walkedAt = match.step;
  const moved = !fresh && distance(figure, { x: figure.anchorX, y: figure.anchorY }) >= PROGRESS;
  if (!fresh && !moved) {
    if (match.step - figure.anchorAt < PATIENCE) return;
    figure.shoveUntil = match.step + SHOVE;
    figure.turn = 0;
  }
  figure.anchorX = figure.x;
  figure.anchorY = figure.y;
  figure.anchorAt = match.step;
}

export function walk(match: Match, figure: Figure, target: Point & { id: number }): void {
  const { speed } = CARDS[figure.kind];
  patience(match, figure);
  const goal = around(match, figure, waypoint(figure, target), target.id);
  const length = distance(figure, goal);
  if (length === 0) return;
  face(figure, goal);
  const stride = Math.min(speed, length);
  const before = { x: figure.x, y: figure.y };
  figure.x += Math.trunc(((goal.x - figure.x) * stride) / length);
  figure.y += Math.trunc(((goal.y - figure.y) * stride) / length);
  keepOnTable(match, figure, before);
  figure.run += stride;
}

/** Zurück auf Tisch oder Brett, falls ein Schritt in die Lücke oder eine Uhr führte. */
export function keepOnTable(match: Match, figure: Figure, before: Point): void {
  const radius = radiusOf(figure);
  figure.x = clamp(figure.x, radius, WIDTH - radius);
  figure.y = clamp(figure.y, radius, HEIGHT - radius);
  for (const clock of match.clocks) pushOutOf(clock, figure);
  if (!inGap(figure.y)) return;
  const bx = before.x < WIDTH / 2 ? BRIDGES[0] : BRIDGES[1];
  if (Math.abs(before.x - bx) <= BRIDGE_HALF && Math.abs(figure.x - bx) <= BRIDGE_HALF + radius) {
    // Auf dem Brett oder an seinem Anfang: seitlich aufs Brett zurück.
    figure.x = clamp(figure.x, bx - BRIDGE_HALF + radius, bx + BRIDGE_HALF - radius);
  } else {
    figure.y = before.y <= GAP_LOW ? GAP_LOW : GAP_HIGH;
  }
}

function pushOutOf(clock: Clock, figure: Figure): void {
  if (clock.hp <= 0) return;
  const room = radiusOf(clock) + radiusOf(figure);
  const length = distance(clock, figure);
  if (length >= room) return;
  if (length === 0) {
    figure.x += room;
    return;
  }
  // Ein Stück mehr, weil beim Runden bis zu zwei Einheiten fehlen.
  figure.x = clock.x + Math.trunc(((figure.x - clock.x) * (room + 2)) / length);
  figure.y = clock.y + Math.trunc(((figure.y - clock.y) * (room + 2)) / length);
}

type Push = { x: number; y: number };

function pushApart(a: Figure, b: Figure, pushes: Map<number, Push>): void {
  const room = radiusOf(a) + radiusOf(b);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * dx + dy * dy >= room * room) return;
  const length = isqrt(dx * dx + dy * dy);
  const [ux, uy, unit] = length === 0 ? [1, 0, 1] : [dx, dy, length];
  const total = CARDS[a.kind].mass + CARDS[b.kind].mass;
  const move = (figure: Figure, other: Figure, sign: number) => {
    if (CARDS[figure.kind].speed === 0) return;
    const share = Math.trunc(((room - length) * CARDS[other.kind].mass) / total);
    const push = pushes.get(figure.id) ?? { x: 0, y: 0 };
    push.x += sign * Math.trunc((ux * share) / unit);
    push.y += sign * Math.trunc((uy * share) / unit);
    if (other.kind === 'elefant') {
      // Wer dem Elefanten im Weg steht, wird zur Seite gedrängt, sonst hielte ihn jeder auf.
      // Zwei Elefanten weichen sich so auch auf dem Brett aus.
      const cross = other.faceX * (figure.y - other.y) - other.faceY * (figure.x - other.x);
      const aside = cross >= 0 ? 1 : -1;
      push.x += Math.trunc((-aside * other.faceY * share) / 1000);
      push.y += Math.trunc((aside * other.faceX * share) / 1000);
    }
    pushes.set(figure.id, push);
  };
  move(a, b, -1);
  move(b, a, 1);
}

/** Alle Überschneidungen zugleich auflösen, damit die Reihenfolge niemanden bevorzugt. */
export function separate(match: Match): void {
  const solid = match.figures.filter((f) => f.kind !== 'falle');
  const passes = (a: Figure, b: Figure) =>
    shoving(match, a) && (b.kind === 'kanone' || b.side === a.side || b.state !== 'attack');
  const pushes = new Map<number, Push>();
  solid.forEach((a, i) => {
    for (let j = i + 1; j < solid.length; j++) {
      const b = solid[j] as Figure;
      if (!passes(a, b) && !passes(b, a)) pushApart(a, b, pushes);
    }
  });
  for (const figure of solid) {
    const push = pushes.get(figure.id);
    if (!push) continue;
    const before = { x: figure.x, y: figure.y };
    figure.x += clamp(push.x, -150, 150);
    figure.y += clamp(push.y, -150, 150);
    keepOnTable(match, figure, before);
  }
}
