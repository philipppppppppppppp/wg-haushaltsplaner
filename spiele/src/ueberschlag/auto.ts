/*
 * Das Holzauto: zwei Räder als Punkte mit festem Abstand (Position Based Dynamics), ein Kreis je
 * Rad gegen die Bahn. Dazu Stoßstangen, die abprallen, und Dachpunkte, die die Bahn nicht
 * berühren dürfen. Nur + - * / und Math.sqrt: Server und Handy rechnen bitgleich.
 */
import { nearest, type Track } from './bahn.js';

export const STEP = 1 / 120;
export const WHEELBASE = 7.4;
export const WHEEL_RADIUS = 1.75;
export const BODY_LENGTH = 11.5;
export const ROOF_HEIGHT = 5.4;
/** Dachpunkte entlang der Achse, von der Mitte aus: hinten, Mitte, vorn. */
export const ROOF_POINTS = [-3.4, 0, 3.4] as const;
/** Stoßstangen: Abstand von der Mitte, Höhe über der Achslinie, Radius. */
export const BUMPER = { along: 4.95, up: 1.2, radius: 0.8 };

export const GRAVITY = 180;
/** Antrieb, solange ein Rad aufliegt, bis zum Fahrtempo. */
const DRIVE = 230;
export const DRIVE_SPEED = 83;
const ROLLING = 30;
const MAX_SPEED = 160;
/** Drehen in der Luft (rad/s², rad/s) und wie schnell es beim Loslassen ausklingt (1/s). */
const SPIN_UP = 42;
const SPIN_MAX = 9.6;
const SPIN_DAMP = 14;
/**
 * So viel Schwung (rad/s) bleibt beim Loslassen: Er bremst nicht bis zum Stillstand. Sonst käme
 * ohne jedes Nachsteuern fast jede Fahrt ins Ziel (scripts/ueberschlag-bot.mjs).
 */
const SPIN_KEEP = 1.4;
/** So viele Schritte ohne Kontakt, bis Halten dreht: kleine Hüpfer zählen nicht. */
const AIR_DELAY = 6;
const CONTACT = WHEEL_RADIUS + 0.12;
const ROOF_TOUCH = 0.5;
const ITERATIONS = 3;
const BOUNCE = 1.3;

export interface Wheel {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Richtung von der Bahn zur Radmitte beim letzten Kontakt. */
  nx: number;
  ny: number;
  on: boolean;
}

export interface Car {
  rear: Wheel;
  front: Wheel;
  /** Schritte in Folge ohne jeden Radkontakt. */
  air: number;
}

const wheel = (x: number): Wheel => ({
  x,
  y: WHEEL_RADIUS,
  vx: 0,
  vy: 0,
  nx: 0,
  ny: 1,
  on: true,
});

export const createCar = (x: number): Car => ({
  rear: wheel(x - WHEELBASE / 2),
  front: wheel(x + WHEELBASE / 2),
  air: 0,
});

export const cloneCar = ({ rear, front, air }: Car): Car => ({
  rear: { ...rear },
  front: { ...front },
  air,
});

/** Mitte zwischen den Achsen und die Einheitsvektoren nach vorn (ux, uy). */
export function frame({ rear, front }: Car) {
  const dx = front.x - rear.x;
  const dy = front.y - rear.y;
  const length = Math.sqrt(dx * dx + dy * dy);
  return { x: (rear.x + front.x) / 2, y: (rear.y + front.y) / 2, ux: dx / length, uy: dy / length };
}

/** Tempo in Fahrtrichtung entlang der Bahn unter den aufliegenden Rädern. */
export function groundSpeed(car: Car) {
  const { rear, front } = car;
  const nx = (rear.on ? rear.nx : 0) + (front.on ? front.nx : 0);
  const ny = (rear.on ? rear.ny : 0) + (front.on ? front.ny : 0);
  const length = Math.sqrt(nx * nx + ny * ny) || 1;
  // Die Tangente zeigt immer nach rechts, auch an einer Kante von der Seite.
  const tx = ny < 0 ? -ny / length : ny / length;
  const ty = ny < 0 ? nx / length : -nx / length;
  const speed = ((rear.vx + front.vx) * tx + (rear.vy + front.vy) * ty) / 2;
  return { speed, tx, ty };
}

function drive(car: Car, hold: boolean) {
  const { speed, tx, ty } = groundSpeed(car);
  const change = hold
    ? Math.max(0, Math.min(DRIVE * STEP, DRIVE_SPEED - speed))
    : -Math.max(-ROLLING * STEP, Math.min(ROLLING * STEP, speed));
  for (const w of [car.rear, car.front]) {
    w.vx += change * tx;
    w.vy += change * ty;
  }
}

function spin(car: Car, hold: boolean) {
  const { rear, front } = car;
  const { x, y } = frame(car);
  const vx = (rear.vx + front.vx) / 2;
  const vy = (rear.vy + front.vy) / 2;
  const rx = front.x - x;
  const ry = front.y - y;
  let turn = (rx * (front.vy - vy) - ry * (front.vx - vx)) / (rx * rx + ry * ry);
  if (hold) turn = Math.min(SPIN_MAX, turn + SPIN_UP * STEP);
  else if (turn > SPIN_KEEP) turn -= (turn - SPIN_KEEP) * SPIN_DAMP * STEP;
  else if (turn < -SPIN_KEEP) turn -= (turn + SPIN_KEEP) * SPIN_DAMP * STEP;
  front.vx = vx - turn * ry;
  front.vy = vy + turn * rx;
  rear.vx = 2 * vx - front.vx;
  rear.vy = 2 * vy - front.vy;
}

function accelerate(car: Car, hold: boolean) {
  if (car.rear.on || car.front.on) drive(car, hold);
  else if (car.air > AIR_DELAY) spin(car, hold);
  for (const w of [car.rear, car.front]) {
    w.vy -= GRAVITY * STEP;
    const speed = Math.sqrt(w.vx * w.vx + w.vy * w.vy);
    if (speed > MAX_SPEED) {
      w.vx *= MAX_SPEED / speed;
      w.vy *= MAX_SPEED / speed;
    }
  }
}

function keepDistance({ rear, front }: Car) {
  const dx = front.x - rear.x;
  const dy = front.y - rear.y;
  const length = Math.sqrt(dx * dx + dy * dy);
  const half = (length - WHEELBASE) / (2 * length);
  rear.x += dx * half;
  rear.y += dy * half;
  front.x -= dx * half;
  front.y -= dy * half;
}

function collide(track: Track, w: Wheel) {
  const near = nearest(track, w.x, w.y, CONTACT);
  if (near.distance === Infinity) return;
  w.on = true;
  w.nx = near.nx;
  w.ny = near.ny;
  const depth = WHEEL_RADIUS - near.distance;
  if (depth > 0) {
    w.x += near.nx * depth;
    w.y += near.ny * depth;
  }
}

function solve(track: Track, car: Car) {
  car.rear.on = false;
  car.front.on = false;
  for (let i = 0; i < ITERATIONS; i += 1) {
    keepDistance(car);
    collide(track, car.rear);
    collide(track, car.front);
  }
}

/** Eine Stoßstange schiebt das ganze Auto zurück und lässt es leicht abprallen. */
function bumper(track: Track, car: Car, along: number) {
  const { x, y, ux, uy } = frame(car);
  const near = nearest(
    track,
    x + ux * along - uy * BUMPER.up,
    y + uy * along + ux * BUMPER.up,
    BUMPER.radius,
  );
  if (near.distance === Infinity) return;
  const depth = BUMPER.radius - near.distance;
  for (const w of [car.rear, car.front]) {
    w.x += near.nx * depth;
    w.y += near.ny * depth;
    const into = Math.min(0, w.vx * near.nx + w.vy * near.ny);
    w.vx -= BOUNCE * into * near.nx;
    w.vy -= BOUNCE * into * near.ny;
  }
}

/** Berührt ein Dachpunkt die Bahn? */
export function roofHit(track: Track, car: Car): boolean {
  const { x, y, ux, uy } = frame(car);
  return ROOF_POINTS.some(
    (along) =>
      nearest(track, x + ux * along - uy * ROOF_HEIGHT, y + uy * along + ux * ROOF_HEIGHT, ROOF_TOUCH)
        .distance !== Infinity,
  );
}

/** Ein Schritt von 1/120 s. */
export function moveCar(track: Track, car: Car, hold: boolean) {
  accelerate(car, hold);
  const { rear, front } = car;
  const before = [rear.x, rear.y, front.x, front.y] as const;
  rear.x += rear.vx * STEP;
  rear.y += rear.vy * STEP;
  front.x += front.vx * STEP;
  front.y += front.vy * STEP;
  solve(track, car);
  rear.vx = (rear.x - before[0]) / STEP;
  rear.vy = (rear.y - before[1]) / STEP;
  front.vx = (front.x - before[2]) / STEP;
  front.vy = (front.y - before[3]) / STEP;
  bumper(track, car, BUMPER.along);
  bumper(track, car, -BUMPER.along);
  car.air = rear.on || front.on ? 0 : car.air + 1;
}
