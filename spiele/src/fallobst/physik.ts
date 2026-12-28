/*
 * Kleine Starrkörper-Physik nach Art von Box2D-Lite: feste Schrittweite, Impulse nacheinander mit
 * Warmstart, Überschneidungen über getrennte Hilfsgeschwindigkeiten, Einschlafen je Stapel.
 * Alles in fester Reihenfolge und nur mit + - * / und Math.sqrt/abs/min/max/floor.
 */
import { createBody, rectangle, setAngle, type Body } from './koerper.js';
import { collide, type Contact, type Point } from './kontakt.js';

export const STEP = 1 / 60;
/** Etwas sanfter als in echt: Sonst wäre ein Wurf über den Tisch nach einem Wimpernschlag vorbei. */
export const GRAVITY = 220;
const ITERATIONS = 12;
const SLOP = 0.03;
const PUSH = 0.2;
/** Ab dieser Aufprallgeschwindigkeit federt es. */
const BOUNCE_FROM = 40;
const SLEEP_SPEED = 2;
const SLEEP_SPIN = 0.12;
const SLEEP_AFTER = 0.5;
const LOST_BELOW = -60;

/** Die Tischfläche, so wie sie auf dem Bühnenfoto zu sehen ist. */
export const TABLE = { left: -24, right: 194 };

interface Impulse extends Point {
  normal: number;
  tangent: number;
  push: number;
  r1x: number;
  r1y: number;
  r2x: number;
  r2y: number;
  massN: number;
  massT: number;
  target: number;
}

interface Pair {
  a: number;
  b: number;
  nx: number;
  ny: number;
  friction: number;
  points: Impulse[];
}

export interface World {
  /** Körper 0 ist der Tisch. */
  bodies: Body[];
  /** Berührungen des letzten Schritts, für den Warmstart nach Paaren abgelegt. */
  pairs: Pair[];
  cache: Map<number, Pair>;
}

export function createWorld(): World {
  const table = createBody({
    x: (TABLE.left + TABLE.right) / 2,
    y: -5,
    corners: rectangle(TABLE.right - TABLE.left, 10),
    density: 0,
    friction: 0.7,
    restitution: 0,
  });
  table.asleep = true;
  return { bodies: [table], pairs: [], cache: new Map() };
}

const keyOf = (a: number, b: number) => a * 1024 + b;

function makePair(world: World, a: number, b: number, contact: Contact): Pair {
  const old = world.cache.get(keyOf(a, b));
  const points = contact.points.map((point) => {
    const before = old?.points.find((p) => p.feature === point.feature);
    return {
      ...point,
      normal: before?.normal ?? 0,
      tangent: before?.tangent ?? 0,
      push: 0,
      r1x: 0,
      r1y: 0,
      r2x: 0,
      r2y: 0,
      massN: 0,
      massT: 0,
      target: 0,
    };
  });
  const friction = Math.sqrt(world.bodies[a]!.friction * world.bodies[b]!.friction);
  return { a, b, nx: contact.nx, ny: contact.ny, friction, points };
}

/** Alle Berührungen, in der Reihenfolge der Körper. */
function findPairs(world: World): Pair[] {
  const { bodies } = world;
  const pairs: Pair[] = [];
  for (let i = 0; i < bodies.length; i += 1) {
    const a = bodies[i]!;
    for (let j = i + 1; j < bodies.length; j += 1) {
      const b = bodies[j]!;
      if (a.gone || b.gone) continue;
      // Der Tisch ist zu breit für den Umkreis, er wird immer genau geprüft, aber nur nah darüber.
      const near =
        i === 0
          ? b.y - b.reach < 1
          : Math.abs(a.x - b.x) <= a.reach + b.reach + 1 &&
            Math.abs(a.y - b.y) <= a.reach + b.reach + 1;
      const contact = near ? collide(a, b) : null;
      if (contact) pairs.push(makePair(world, i, j, contact));
    }
  }
  return pairs;
}

/** Wer mit einem wachen Körper zusammenhängt, wacht auf. Gibt je Körper seine Gruppe zurück. */
function wake(world: World, pairs: Pair[]): number[] {
  const group = world.bodies.map((_body, i) => i);
  const root = (i: number): number => {
    while (group[i] !== i) i = group[i]!;
    return i;
  };
  for (const { a, b } of pairs) {
    if (a === 0) continue;
    const ra = root(a);
    const rb = root(b);
    group[Math.max(ra, rb)] = Math.min(ra, rb);
  }
  const roots = group.map((_g, i) => root(i));
  const awake = new Set(roots.filter((_r, i) => !world.bodies[i]!.asleep));
  world.bodies.forEach((body, i) => {
    if (i > 0 && body.asleep && awake.has(roots[i]!)) {
      body.asleep = false;
      body.quiet = 0;
    }
  });
  return roots;
}

function applyImpulse(a: Body, b: Body, p: Impulse, ix: number, iy: number): void {
  a.vx -= a.im * ix;
  a.vy -= a.im * iy;
  a.w -= a.ii * (p.r1x * iy - p.r1y * ix);
  b.vx += b.im * ix;
  b.vy += b.im * iy;
  b.w += b.ii * (p.r2x * iy - p.r2y * ix);
}

const effectiveMass = (a: Body, b: Body, p: Impulse, x: number, y: number) => {
  const c1 = p.r1x * y - p.r1y * x;
  const c2 = p.r2x * y - p.r2y * x;
  return 1 / (a.im + b.im + a.ii * c1 * c1 + b.ii * c2 * c2);
};

/** Geschwindigkeit von B gegen A am Berührpunkt, in Richtung (x, y). */
const relative = (a: Body, b: Body, p: Impulse, x: number, y: number) =>
  (b.vx - b.w * p.r2y - a.vx + a.w * p.r1y) * x + (b.vy + b.w * p.r2x - a.vy - a.w * p.r1x) * y;

function prepare(world: World, pair: Pair): void {
  const a = world.bodies[pair.a]!;
  const b = world.bodies[pair.b]!;
  const { nx, ny } = pair;
  for (const p of pair.points) {
    p.r1x = p.x - a.x;
    p.r1y = p.y - a.y;
    p.r2x = p.x - b.x;
    p.r2y = p.y - b.y;
    p.massN = effectiveMass(a, b, p, nx, ny);
    p.massT = effectiveMass(a, b, p, -ny, nx);
    const speed = relative(a, b, p, nx, ny);
    const bounce = speed < -BOUNCE_FROM ? -Math.max(a.restitution, b.restitution) * speed : 0;
    // Noch ein Spalt: Er darf sich in diesem Schritt gerade schließen.
    p.target = p.sep > 0 ? -p.sep / STEP : bounce;
  }
}

function warmStart(world: World, pair: Pair): void {
  const a = world.bodies[pair.a]!;
  const b = world.bodies[pair.b]!;
  const { nx, ny } = pair;
  for (const p of pair.points) {
    applyImpulse(a, b, p, nx * p.normal - ny * p.tangent, ny * p.normal + nx * p.tangent);
  }
}

function solve(world: World, pair: Pair): void {
  const a = world.bodies[pair.a]!;
  const b = world.bodies[pair.b]!;
  const { nx, ny, friction } = pair;
  for (const p of pair.points) {
    const total = Math.max(p.normal + p.massN * (p.target - relative(a, b, p, nx, ny)), 0);
    const change = total - p.normal;
    p.normal = total;
    applyImpulse(a, b, p, nx * change, ny * change);
  }
  for (const p of pair.points) {
    const limit = friction * p.normal;
    const wanted = p.tangent - p.massT * relative(a, b, p, -ny, nx);
    const total = Math.max(-limit, Math.min(limit, wanted));
    const change = total - p.tangent;
    p.tangent = total;
    applyImpulse(a, b, p, -ny * change, nx * change);
  }
}

/** Schiebt Überschneidungen auseinander, ohne den Körpern Schwung zu geben. */
function separate(world: World, pair: Pair): void {
  const a = world.bodies[pair.a]!;
  const b = world.bodies[pair.b]!;
  const { nx, ny } = pair;
  for (const p of pair.points) {
    const want = (PUSH / STEP) * Math.max(0, -p.sep - SLOP);
    const speed =
      (b.px - b.pw * p.r2y - a.px + a.pw * p.r1y) * nx +
      (b.py + b.pw * p.r2x - a.py - a.pw * p.r1x) * ny;
    const total = Math.max(p.push + p.massN * (want - speed), 0);
    const change = total - p.push;
    p.push = total;
    a.px -= a.im * nx * change;
    a.py -= a.im * ny * change;
    a.pw -= a.ii * (p.r1x * ny - p.r1y * nx) * change;
    b.px += b.im * nx * change;
    b.py += b.im * ny * change;
    b.pw += b.ii * (p.r2x * ny - p.r2y * nx) * change;
  }
}

function integrate(body: Body, rolling: boolean): void {
  // Rollwiderstand: Früchte kommen zur Ruhe, statt ewig weiterzukullern.
  if (rolling) {
    body.vx *= 1 - 1.3 * STEP;
    body.w *= 1 - 3.5 * STEP;
  }
  body.x += (body.vx + body.px) * STEP;
  body.y += (body.vy + body.py) * STEP;
  setAngle(body, body.a + (body.w + body.pw) * STEP);
  body.px = 0;
  body.py = 0;
  body.pw = 0;
  const still =
    body.vx * body.vx + body.vy * body.vy < SLEEP_SPEED * SLEEP_SPEED &&
    Math.abs(body.w) < SLEEP_SPIN;
  body.quiet = still ? body.quiet + STEP : 0;
  if (body.y < LOST_BELOW) body.gone = true;
}

/** Eine Gruppe schläft erst, wenn alle darin ruhig sind. */
function sleep(world: World, roots: number[]): void {
  const restless = new Set(
    roots.filter((_r, i) => !world.bodies[i]!.asleep && world.bodies[i]!.quiet < SLEEP_AFTER),
  );
  world.bodies.forEach((body, i) => {
    if (body.asleep || restless.has(roots[i]!)) return;
    body.asleep = true;
    body.vx = 0;
    body.vy = 0;
    body.w = 0;
  });
}

/** Ein Schritt von 1/60 s. */
export function step(world: World): void {
  const pairs = findPairs(world);
  const roots = wake(world, pairs);
  const active = pairs.filter((pair) => !world.bodies[pair.b]!.asleep);
  for (const body of world.bodies) {
    if (!body.asleep && !body.gone) body.vy -= GRAVITY * STEP;
  }
  for (const pair of active) prepare(world, pair);
  for (const pair of active) warmStart(world, pair);
  for (let i = 0; i < ITERATIONS; i += 1) {
    for (const pair of active) solve(world, pair);
    for (const pair of active) separate(world, pair);
  }
  const touching = new Set(active.flatMap((pair) => [pair.a, pair.b]));
  world.bodies.forEach((body, i) => {
    if (!body.asleep && !body.gone) integrate(body, body.circle && touching.has(i));
  });
  sleep(world, roots);
  world.pairs = pairs;
  world.cache = new Map(pairs.map((pair) => [keyOf(pair.a, pair.b), pair]));
}

/** Liegt oder steht alles? Verlorene Körper zählen nicht mehr. */
export const atRest = (world: World) => world.bodies.every((body) => body.asleep || body.gone);
