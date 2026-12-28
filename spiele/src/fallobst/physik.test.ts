import { createBody, rectangle, setAngle, type Body, type Shape } from './koerper.js';
import { collide, MARGIN } from './kontakt.js';
import { replay } from './log.js';
import { atRest, createWorld, step, TABLE, type World } from './physik.js';
import { LEVELS } from './aufbauten.js';
import { createItem } from './dinge.js';
import { createGame } from './rules.js';

const base = { x: 0, y: 0, density: 1, friction: 0.5, restitution: 0.1 };
const box = (over: Partial<Shape> = {}) =>
  createBody({ ...base, corners: rectangle(10, 10), ...over });
const ball = (over: Partial<Shape> = {}) => createBody({ ...base, radius: 3, ...over });

const run = (world: World, steps: number) => {
  for (let i = 0; i < steps; i += 1) step(world);
};
const snapshot = (bodies: Body[]) => bodies.map((b) => [b.x, b.y, b.a]);

describe('Berührungen', () => {
  it('Kästen: zwei Punkte auf der Auflagefläche, Normale von a nach b', () => {
    const contact = collide(box(), box({ x: 2, y: 9.9 }))!;
    expect(contact.ny).toBeCloseTo(1);
    expect(contact.points).toHaveLength(2);
    expect(contact.points[0]!.sep).toBeCloseTo(-0.1);
    expect(collide(box(), box({ y: 10 + 2 * MARGIN }))).toBeNull();
    expect(collide(box(), box({ x: 10 + 2 * MARGIN }))).toBeNull();
  });

  it('gekippter Kasten berührt mit einer Ecke', () => {
    const tilted = box({ y: 12 });
    setAngle(tilted, Math.PI / 4);
    const contact = collide(box(), tilted)!;
    expect(contact.points).toHaveLength(1);
    expect(contact.points[0]!.x).toBeCloseTo(0, 5);
  });

  it('schräge Kanten: Überschneidung wird auch neben einer kurzen Fläche gefunden', () => {
    const [left, right] = [83.9, 89.9].map((x) => createItem('zwerg', x, 26.75));
    const contact = collide(left!, right!)!;
    expect(contact.nx).toBeGreaterThan(0.9);
    expect(Math.min(...contact.points.map((p) => p.sep))).toBeLessThan(-1);
  });

  it('Kugel: gegen Kugel, gegen Kasten in beiden Reihenfolgen, auch mit Mitte im Kasten', () => {
    expect(collide(ball(), ball({ x: 7 }))).toBeNull();
    expect(collide(ball(), ball({ x: 5 }))!.nx).toBeCloseTo(1);
    expect(collide(ball(), ball())!.ny).toBe(1);
    expect(collide(box(), ball({ y: 7.9 }))!.ny).toBeCloseTo(1);
    expect(collide(ball({ y: 7.9 }), box())!.ny).toBeCloseTo(-1);
    expect(collide(box(), ball({ y: 9 }))).toBeNull();
    expect(collide(box(), ball({ x: -4, y: 1 }))!.nx).toBeCloseTo(-1);
    expect(collide(box(), ball({ x: 1, y: -4 }))!.ny).toBeCloseTo(-1);
  });
});

describe('Welt', () => {
  it('ein Kasten fällt auf den Tisch, liegt ruhig und schläft ein', () => {
    const world = createWorld();
    const crate = box({ x: 50, y: 20 });
    world.bodies.push(crate);
    run(world, 180);
    expect(crate.y).toBeCloseTo(5, 1);
    expect(atRest(world)).toBe(true);
  });

  it('neben dem Tisch verschwindet, was fällt', () => {
    const world = createWorld();
    const fallen = ball({ x: TABLE.right + 20, y: 5 });
    world.bodies.push(fallen);
    run(world, 120);
    expect(fallen.gone).toBe(true);
    expect(atRest(world)).toBe(true);
  });

  it('eine rollende Frucht kommt zur Ruhe', () => {
    const world = createWorld();
    const fruit = ball({ x: 40, y: 3 });
    fruit.vx = 40;
    world.bodies.push(fruit);
    run(world, 360);
    expect(atRest(world)).toBe(true);
    expect(fruit.x).toBeGreaterThan(50);
  });

  it('in keinem Aufbau stecken Teile ineinander', () => {
    LEVELS.forEach(({ name }, level) => {
      const { bodies } = createGame(level).world;
      bodies.forEach((a, i) => {
        for (const b of bodies.slice(i + 1)) {
          const depths = collide(a, b)?.points.map((p) => p.sep) ?? [];
          expect(Math.min(0, ...depths), name).toBeGreaterThan(-0.05);
        }
      });
    });
  });

  // Rechen-Test: mit Abdeckungsmessung auf dem CI-Rechner kann er die üblichen 5 s reißen.
  it('jeder Aufbau steht 5 Sekunden ohne Schuss und schläft dann', { timeout: 30_000 }, () => {
    LEVELS.forEach(({ name }, level) => {
      const game = createGame(level);
      const bodies = game.pieces.map((piece) => piece.body);
      const before = snapshot(bodies);
      for (const body of bodies) body.asleep = false;
      run(game.world, 300);
      bodies.forEach((body, i) => {
        const [x, y, a] = before[i] as [number, number, number];
        const moved = Math.sqrt((body.x - x) * (body.x - x) + (body.y - y) * (body.y - y));
        expect(moved, `${name}, Teil ${i}`).toBeLessThan(0.3);
        expect(Math.abs(body.a - a), `${name}, Teil ${i}`).toBeLessThan(Math.PI / 180);
      });
      expect(atRest(game.world), name).toBe(true);
    });
  });

  it('gleiche Eingaben ergeben Bit für Bit die gleiche Endlage', () => {
    const final = () => snapshot(replay(9, '110.95,230.100')!.world.bodies);
    expect(final()).toEqual(final());
  });

  it('feste Endwerte: Eine Änderung an Physik oder Aufbau fällt auf', () => {
    // Wenn das bricht, rechnet die neue Fassung alte Protokolle anders. Nur mit Absicht anpassen.
    const game = replay(2, '200.45,450.70')!;
    expect(snapshot(game.pieces.map((piece) => piece.body))).toEqual([
      [53.02057157956495, 6.972141454115214, -0.0001191913807568254],
      [58.9469809880776, 20.967410022105895, 0.00041677984295483515],
      [66.59042450931439, 34.957438771283506, 0.0015366578689343208],
      [83.88379216685532, 6.986055938671178, 0.000009224866612977863],
      [84.9648409203117, 20.967626486739782, 0.00019435107038192755],
      [109.49136827726731, 6.6601612835596695, -4.174767680279545],
      [141.99651929494024, 8.265308414256735, -0.0009088035974037322],
      [144.79964831537987, 25.058872208300425, -0.0002094328741696971],
      [143.07181981663499, 43.32405597851319, 0.00024961307563653],
      [124.8857773353842, 9.122503498010872, -0.6848876765942927],
      [25.161282651731735, 4.16999999999954, 5.053528850006803],
      [120.14109324053538, 14.515026042629827, -2.2060082053485486],
    ]);
  });
});
