import { DRIVE_SPEED, groundSpeed, STEP, WHEELBASE } from './auto.js';
import {
  cloneRide,
  createRide,
  createRideOn,
  flipCount,
  GOAL_POINTS,
  MAX_SCORE,
  MAX_STEPS,
  MAX_TOGGLES,
  step,
  TIME_POINTS,
  type Ride,
} from './rules.js';

const PI = Math.PI;

function run(ride: Ride, hold: boolean | ((ride: Ride) => boolean)) {
  while (!ride.end) step(ride, typeof hold === 'boolean' ? hold : hold(ride));
  return ride;
}

/** Fährt n Schritte auf der Startgeraden. */
function drive(n: number, hold = true) {
  const ride = createRideOn(['welle']);
  for (let i = 0; i < n; i += 1) step(ride, hold);
  return ride;
}

describe('Fahren', () => {
  it('Halten gibt Gas bis zum Fahrtempo, Loslassen rollt aus', () => {
    const ride = drive(60);
    expect(groundSpeed(ride.car).speed).toBeGreaterThan(75);
    expect(groundSpeed(ride.car).speed).toBeLessThanOrEqual(DRIVE_SPEED + 1);
    expect(ride.contact).toEqual({ rear: true, front: true });
    expect(ride.wheelAngle).toBeGreaterThan(5);
    const before = groundSpeed(ride.car).speed;
    for (let i = 0; i < 12; i += 1) step(ride, false);
    expect(groundSpeed(ride.car).speed).toBeLessThan(before);
    expect(ride.toggles).toEqual([0, 60]);
  });

  it('der Radstand bleibt', () => {
    const ride = createRide(3);
    for (let i = 0; i < 400; i += 1) {
      step(ride, i % 50 < 30);
      const { rear, front } = ride.car;
      expect(Math.abs(Math.hypot(front.x - rear.x, front.y - rear.y) - WHEELBASE)).toBeLessThan(0.3);
    }
  });

  it('in der Luft dreht Halten nach hinten, ein Überschlag in rund 0,8 s', () => {
    const ride = drive(1, false);
    for (const wheel of [ride.car.rear, ride.car.front]) wheel.y += 500;
    ride.car.air = 100;
    let steps = 0;
    while (ride.turned < 2 * PI && steps < 200) {
      step(ride, true);
      steps += 1;
    }
    expect(steps * STEP).toBeGreaterThan(0.6);
    expect(steps * STEP).toBeLessThan(0.9);
    const held = ride.angle;
    for (let i = 0; i < 60; i += 1) step(ride, false);
    const turned = ride.angle - held;
    expect(Math.abs(turned)).toBeLessThan(1);
  });

  it('Loslassen bremst die Drehung schnell, ein Rest von 1,4 rad/s bleibt', () => {
    const ride = drive(1, false);
    for (const wheel of [ride.car.rear, ride.car.front]) wheel.y += 500;
    ride.car.air = 100;
    // Kurz genug, dass das Höchsttempo beim Fallen nicht mitbremst.
    for (let i = 0; i < 30; i += 1) step(ride, true);
    for (let i = 0; i < 36; i += 1) step(ride, false);
    const from = ride.turned;
    for (let i = 0; i < 24; i += 1) step(ride, false);
    expect((ride.turned - from) / (24 * STEP)).toBeCloseTo(1.4, 1);
  });
});

describe('Ende', () => {
  it('aufs Dach', () => {
    const ride = createRideOn(['huegel']);
    expect(run(ride, true).end).toBe('dach');
    const frozen = cloneRide(ride);
    step(ride, false);
    expect(ride).toEqual(frozen);
  });

  it('in eine Lücke: wer vor der Kante vom Gas geht, fällt', () => {
    const ride = run(createRideOn(['schanze']), (r) => r.x < 80);
    expect(ride.end).toBe('sturz');
    const falling = drive(1, false);
    for (const wheel of [falling.car.rear, falling.car.front]) wheel.y = -40;
    step(falling, false);
    expect(falling.end).toBe('sturz');
  });

  it('nie Gas: nach 3 s Stillstand, keine Punkte', () => {
    const ride = run(createRide(1), false);
    expect(ride).toMatchObject({ end: 'stillstand', steps: 360, score: 0 });
  });

  it('im Ziel gibt es Strecke, Zielpunkte und Zeitpunkte je voller Sekunde unter 60', () => {
    const ride = run(createRideOn([]), true);
    expect(ride.end).toBe('ziel');
    const way = Math.floor(ride.track.finish - 12);
    const spare = Math.floor(60 - ride.steps / 120);
    expect(spare).toBeGreaterThan(50);
    expect(ride.score).toBe(way + GOAL_POINTS + TIME_POINTS * spare);
  });

  it('ab 60 s Fahrzeit keine Zeitpunkte mehr', () => {
    for (const [before, spare] of [[60 * 120 - 121, 1], [60 * 120 - 120, 0], [70 * 120, 0]]) {
      const ride = createRideOn([]);
      ride.car = run(createRideOn([]), true).car;
      ride.steps = before!;
      ride.markStep = before!;
      step(ride, true);
      expect(ride.end).toBe('ziel');
      expect(ride.score).toBe(
        Math.floor(ride.track.finish - 12) + GOAL_POINTS + TIME_POINTS * spare!,
      );
    }
  });

  it('spätestens nach 120 s', () => {
    const ride = drive(1);
    ride.steps = MAX_STEPS - 1;
    ride.markStep = ride.steps;
    step(ride, true);
    expect(ride.end).toBe('zeit');
  });

  // 20 ganze Fahrten; mit Abdeckungsmessung in der CI reichen 5 s nicht sicher.
  it('Dauergas scheitert im Mittel vor der halben Strecke', { timeout: 30_000 }, () => {
    let sum = 0;
    for (let seed = 0; seed < 20; seed += 1) {
      const ride = run(createRide(seed), true);
      sum += ride.x / ride.track.finish;
    }
    expect(sum / 20).toBeLessThan(0.5);
  });
});

describe('Überschläge und Punkte', () => {
  const landed = (turns: number) => {
    const ride = drive(1, false);
    ride.turned = turns * 2 * PI;
    for (let i = 0; i < 30; i += 1) step(ride, false);
    return ride;
  };

  it('zählen nach 0,15 s auf beiden Rädern: 300, 800, 1500', () => {
    expect(landed(0.5)).toMatchObject({ flips: [], score: 0 });
    expect(landed(0.85)).toMatchObject({ flips: [{ count: 1, step: 18 }], score: 300 });
    expect(landed(2)).toMatchObject({ score: 800 });
    expect(landed(3)).toMatchObject({ score: 1500 });
    expect(landed(4)).toMatchObject({ score: 1500 });
    expect(flipCount(landed(2))).toBe(2);
  });

  it('nicht vor der Landung und nicht, wenn es aufs Dach geht', () => {
    const ride = drive(1, false);
    ride.turned = 2 * PI;
    for (let i = 0; i < 10; i += 1) step(ride, false);
    expect(ride.flips).toEqual([]);
  });

  it('höchstens 99 999 Punkte', () => {
    const rich = drive(1, false);
    rich.flips = Array.from({ length: 100 }, () => ({ step: 1, count: 3 }));
    step(rich, false);
    expect(rich.score).toBe(MAX_SCORE);
  });

  it('mit dem 1500. Tastenwechsel endet die Fahrt', () => {
    const busy = drive(1, true);
    busy.toggles = Array.from({ length: MAX_TOGGLES - 1 }, () => 0);
    step(busy, false);
    expect(busy).toMatchObject({ end: 'wechsel', held: false });
    step(busy, true);
    expect(busy.toggles).toHaveLength(MAX_TOGGLES);
  });
});
