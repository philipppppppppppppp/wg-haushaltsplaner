/*
 * Fallobst: fünf Schüsse aus der Steinschleuder auf Gartenzwerge. Die Startzahl wählt den Aufbau,
 * verschiebt ihn ein wenig und mischt das Obst. Ein Spiel verändert sich Schritt für Schritt
 * (1/60 s); der Client zeigt jeden Schritt, der Server rechnet sie am Stück.
 */
import { cos, createRng, PI, sin } from '../lib/index.js';
import { LEVELS, place } from './aufbauten.js';
import { createFruit, createItem, FRUITS, type Fruit, type Kind } from './dinge.js';
import type { Body } from './koerper.js';
import { atRest, createWorld, step, type World } from './physik.js';

export const MAX_SHOTS = 5;
/** Höchstens 8 s je Schuss. */
export const MAX_TICKS = 480;
export const MIN_ANGLE = -100;
export const MAX_ANGLE = 850;
export const MAX_POWER = 100;
/** Ruhepunkt der Schleuder: Hier startet das Obst. */
export const SLING = { x: 22.1, y: 26 };

const BAG: readonly Fruit[] = ['apfel', 'apfel', 'zitrone', 'zitrone', 'limette'];
const BASE_SPEED = 40;
const SPEED_PER_POWER = 1.3;
/** Ab 50 Grad Neigung gilt etwas als umgeworfen. */
const TIPPED = (50 * PI) / 180;
/** Ein Zwerg schon, wenn er am Ende eines Schusses so schief oder so viel tiefer steht (cm). */
const GNOME_UPRIGHT = cos((30 * PI) / 180);
const GNOME_DROP = 5;
/** Unter die Tischplatte gerutscht. */
const FALLEN = -3;
const POINTS = { zwerg: 1000, kiste: 50, karton: 50, dose: 50, dose2: 50 };
const SPARE_SHOT = 500;

export interface Shot {
  /** Zehntelgrad, 0 ist nach rechts, 900 wäre senkrecht nach oben. */
  angle: number;
  /** 0 bis 100. */
  power: number;
}

export interface Piece {
  kind: Kind;
  body: Body;
  /** Umgeworfen oder vom Tisch: bleibt so. */
  down: boolean;
  /** Höhe des Schwerpunkts am Anfang. */
  start: number;
}

export interface Game {
  level: number;
  world: World;
  pieces: Piece[];
  fruits: readonly Fruit[];
  shots: Shot[];
  /** Ein Schuss läuft. */
  flying: boolean;
  ticks: number;
}

function shuffle(seed: number) {
  const rng = createRng(seed);
  const shift = (rng.below(41) - 20) / 10;
  const bag = [...BAG];
  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = rng.below(i + 1);
    [bag[i], bag[j]] = [bag[j]!, bag[i]!];
  }
  return { shift, fruits: bag };
}

export const levelFor = (seed: number) => (seed >>> 0) % LEVELS.length;

export function createGame(seed: number): Game {
  const level = levelFor(seed);
  const { shift, fruits } = shuffle(seed);
  const world = createWorld();
  const pieces = place(LEVELS[level]!.build).map(({ item, x, y }) => {
    const body = createItem(item, x + shift, y);
    world.bodies.push(body);
    return { kind: item, body, down: false, start: body.y };
  });
  return { level, world, pieces, fruits, shots: [], flying: false, ticks: 0 };
}

export const gnomesLeft = (game: Game) =>
  game.pieces.filter((piece) => piece.kind === 'zwerg' && !piece.down).length;

export const shotsLeft = (game: Game) => MAX_SHOTS - game.shots.length;

export const isOver = (game: Game) =>
  !game.flying && (shotsLeft(game) === 0 || gnomesLeft(game) === 0);

const worth = (kind: Kind) => (kind in POINTS ? POINTS[kind as keyof typeof POINTS] : 0);

export function points(game: Game): number {
  const hits = game.pieces.reduce((sum, p) => sum + (p.down ? worth(p.kind) : 0), 0);
  return gnomesLeft(game) === 0 ? hits + SPARE_SHOT * shotsLeft(game) : hits;
}

const inRange = (value: number, min: number, max: number) =>
  Number.isInteger(value) && value >= min && value <= max;

export const isShot = ({ angle, power }: Shot) =>
  inRange(angle, MIN_ANGLE, MAX_ANGLE) && inRange(power, 0, MAX_POWER);

/** Geschwindigkeit, mit der das Obst die Schleuder verlässt. */
export function launch(fruit: Fruit, { angle, power }: Shot) {
  const radians = (angle * PI) / 1800;
  const speed = (BASE_SPEED + SPEED_PER_POWER * power) * FRUITS[fruit].speed;
  return { vx: speed * cos(radians), vy: speed * sin(radians) };
}

/** Lässt los. Gibt false, wenn gerade nicht geschossen werden darf. */
export function shoot(game: Game, shot: Shot): boolean {
  if (game.flying || isOver(game) || !isShot(shot)) return false;
  const fruit = game.fruits[game.shots.length]!;
  const body = createFruit(fruit, SLING.x, SLING.y);
  Object.assign(body, launch(fruit, shot));
  game.world.bodies.push(body);
  game.pieces.push({ kind: fruit, body, down: false, start: body.y });
  game.shots.push(shot);
  game.flying = true;
  game.ticks = 0;
  return true;
}

const isLost = ({ body }: Piece) => body.gone || body.y < FALLEN;

/** Während des Flugs zählt für Zwerge nur, was vom Tisch ist: Sie können sich noch fangen. */
const isDown = (piece: Piece) =>
  isLost(piece) || (piece.kind !== 'zwerg' && Math.abs(piece.body.a) > TIPPED);

/** Nach dem Schuss: schief oder abgerutscht. */
const isToppled = ({ kind, body, start }: Piece) =>
  kind === 'zwerg' && (body.c < GNOME_UPRIGHT || start - body.y > GNOME_DROP);

/** Ein Schritt. Gibt zurück, ob der Schuss noch läuft. */
export function tick(game: Game): boolean {
  if (!game.flying) return false;
  step(game.world);
  game.ticks += 1;
  for (const piece of game.pieces) piece.down ||= isDown(piece);
  game.flying = game.ticks < MAX_TICKS && !atRest(game.world);
  if (!game.flying) for (const piece of game.pieces) piece.down ||= isToppled(piece);
  return game.flying;
}

/** Ein ganzer Schuss am Stück. */
export function runShot(game: Game, shot: Shot): boolean {
  if (!shoot(game, shot)) return false;
  while (tick(game));
  return true;
}
