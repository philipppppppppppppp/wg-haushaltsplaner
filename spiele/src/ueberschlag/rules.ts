/*
 * Überschlag: Ein Holzauto fährt über eine Holzbahn. Halten gibt Gas, in der Luft dreht Halten
 * das Auto nach hinten. Ein Dachpunkt auf der Bahn beendet die Fahrt. Die Startzahl wählt die
 * Teile. Eine Fahrt läuft in festen Schritten von 1/120 s und zeichnet die Tastenwechsel auf.
 */
import { atan2, PI } from '../lib/index.js';
import { createCar, cloneCar, frame, groundSpeed, moveCar, roofHit, STEP, WHEEL_RADIUS, type Car } from './auto.js';
import { buildTrack, layout, type Track } from './bahn.js';

export const STEPS_PER_SECOND = 120;
export const MAX_STEPS = 120 * STEPS_PER_SECOND;
export const MAX_TOGGLES = 1500;
export const MAX_SCORE = 99999;
export const GOAL_POINTS = 500;
/** Im Ziel je voller Sekunde unter TIME_LIMIT Fahrzeit (nur gefahrene Schritte). */
export const TIME_POINTS = 20;
const TIME_LIMIT = 60 * STEPS_PER_SECOND;
/** Punkte für 1, 2, 3 und mehr Überschläge in einem Sprung. */
export const FLIP_POINTS = [300, 800, 1500] as const;
const START_X = 12;
/** 3 s ohne einen neuen Zentimeter. */
const STALL_STEPS = 3 * STEPS_PER_SECOND;
const FALL_Y = -25;
/** 0,15 s auf beiden Rädern, dann zählt der Überschlag. */
const LANDING_STEPS = 18;
/** Ab rund 280° gilt eine Drehung als voller Überschlag, die Landung darf den Rest nehmen. */
const FLIP_SLACK = (80 * PI) / 180;

export type EndReason = 'dach' | 'sturz' | 'stillstand' | 'ziel' | 'zeit' | 'wechsel';

export interface Flip {
  /** Schritt, in dem gezählt wurde. */
  step: number;
  /** Überschläge in diesem Sprung. */
  count: number;
}

export interface Ride {
  readonly track: Track;
  car: Car;
  steps: number;
  held: boolean;
  /** Schritte, in denen Halten an- oder ausging. */
  toggles: number[];
  /** Lage: Mitte zwischen den Achsen in cm, Winkel des Körpers (links herum, 0 = waagrecht). */
  x: number;
  y: number;
  angle: number;
  /** Drehwinkel der Räder, vorwärts gerollt zählt positiv. */
  wheelAngle: number;
  wheelSpeed: number;
  contact: { rear: boolean; front: boolean };
  /** Weitester Punkt. */
  best: number;
  /** Stillstandsuhr: letzter neue Zentimeter und wann er erreicht wurde. */
  mark: number;
  markStep: number;
  /** Seit der letzten sicheren Landung gedreht (rad) und Schritte auf beiden Rädern. */
  turned: number;
  landed: number;
  flips: Flip[];
  score: number;
  end: EndReason | null;
}

export function createRideOn(ids: readonly string[]): Ride {
  return {
    track: buildTrack(ids),
    car: createCar(START_X),
    steps: 0,
    held: false,
    toggles: [],
    x: START_X,
    y: WHEEL_RADIUS,
    angle: 0,
    wheelAngle: 0,
    wheelSpeed: 0,
    contact: { rear: true, front: true },
    best: START_X,
    mark: START_X,
    markStep: 0,
    turned: 0,
    landed: 0,
    flips: [],
    score: 0,
    end: null,
  };
}

export const createRide = (seed: number): Ride => createRideOn(layout(seed));

/** Kopie zum Weiterprobieren; die Bahn bleibt dieselbe. */
export const cloneRide = (ride: Ride): Ride => ({
  ...ride,
  car: cloneCar(ride.car),
  contact: { ...ride.contact },
  toggles: ride.toggles.slice(),
  flips: ride.flips.slice(),
});

export const flipCount = (ride: Ride) => ride.flips.reduce((sum, flip) => sum + flip.count, 0);

function points(ride: Ride): number {
  const way = Math.floor(Math.min(ride.best, ride.track.finish) - START_X);
  const flips = ride.flips.reduce(
    (sum, flip) => sum + FLIP_POINTS[Math.min(flip.count, FLIP_POINTS.length) - 1]!,
    0,
  );
  const spare = Math.floor(Math.max(0, TIME_LIMIT - ride.steps) / STEPS_PER_SECOND);
  const goal = ride.end === 'ziel' ? GOAL_POINTS + TIME_POINTS * spare : 0;
  return Math.min(MAX_SCORE, Math.max(0, way) + flips + goal);
}

function follow(ride: Ride) {
  const { car } = ride;
  const { x, y, ux, uy } = frame(car);
  const angle = atan2(uy, ux);
  let delta = angle - ride.angle;
  if (delta > PI) delta -= 2 * PI;
  else if (delta < -PI) delta += 2 * PI;
  ride.turned += delta;
  ride.x = x;
  ride.y = y;
  ride.angle = angle;
  ride.contact.rear = car.rear.on;
  ride.contact.front = car.front.on;
  if (car.rear.on || car.front.on) ride.wheelSpeed = groundSpeed(car).speed / WHEEL_RADIUS;
  ride.wheelAngle += ride.wheelSpeed * STEP;
}

/** Nach 0,15 s auf beiden Rädern zählt, was seit der letzten Landung gedreht wurde. */
function land(ride: Ride) {
  ride.landed = ride.contact.rear && ride.contact.front ? ride.landed + 1 : 0;
  if (ride.landed < LANDING_STEPS) return;
  const count = Math.floor((ride.turned + FLIP_SLACK) / (2 * PI));
  if (count > 0) ride.flips.push({ step: ride.steps, count });
  ride.turned = 0;
}

function endOf(ride: Ride): EndReason | null {
  if (roofHit(ride.track, ride.car)) return 'dach';
  if (ride.y < FALL_Y) return 'sturz';
  if (ride.x >= ride.track.finish) return 'ziel';
  if (ride.steps - ride.markStep >= STALL_STEPS) return 'stillstand';
  // Mehr Tastenwechsel nimmt das Protokoll nicht auf: Nach dem letzten Loslassen ist Schluss.
  if (ride.toggles.length >= MAX_TOGGLES && !ride.held) return 'wechsel';
  return ride.steps >= MAX_STEPS ? 'zeit' : null;
}

/** Ein Schritt mit gedrückter oder losgelassener Taste. Nach dem Ende passiert nichts. */
export function step(ride: Ride, hold: boolean): void {
  if (ride.end) return;
  if (hold !== ride.held) {
    ride.toggles.push(ride.steps);
    ride.held = hold;
  }
  moveCar(ride.track, ride.car, ride.held);
  ride.steps += 1;
  follow(ride);
  ride.best = Math.max(ride.best, ride.x);
  // Neuer Zentimeter: Die Stillstandsuhr beginnt von vorn.
  if (ride.x >= ride.mark + 1) {
    ride.mark = ride.x;
    ride.markStep = ride.steps;
  }
  ride.end = endOf(ride);
  if (!ride.end || ride.end === 'ziel') land(ride);
  ride.score = points(ride);
}
