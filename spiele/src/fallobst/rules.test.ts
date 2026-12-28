import { LEVELS } from './aufbauten.js';
import { setAngle, type Body } from './koerper.js';
import { score } from './log.js';
import {
  createGame,
  gnomesLeft,
  isOver,
  launch,
  levelFor,
  MAX_SHOTS,
  MAX_TICKS,
  points,
  runShot,
  shoot,
  tick,
} from './rules.js';
import { SOLUTIONS } from './solutions.fixture.js';

const SHOT = { angle: 300, power: 60 };
/**
 * Schüsse, die irgendwer blind abgeben könnte: versetztes Raster, jeder Winkel und jede Kraft
 * kommen vor. Das volle Raster rechnet scripts/fallobst-loesbar.mjs.
 */
const BLIND = [0, 150, 300, 450, 600].flatMap((angle, i) =>
  (i % 2 === 0 ? [65] : [45, 85]).map((power) => ({ angle, power })),
);
/** Rechen-Tests: mit Abdeckungsmessung auf dem CI-Rechner reichen die üblichen 5 s nicht. */
const RECHENZEIT = { timeout: 30_000 };

describe('Spiel', () => {
  it('die Startzahl wählt Aufbau, Verschiebung und Reihenfolge des Obsts', () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(24);
    const a = createGame(3);
    const b = createGame(3 + LEVELS.length);
    expect(levelFor(3)).toBe(3);
    expect(b.level).toBe(a.level);
    const shift = b.pieces[0]!.body.x - a.pieces[0]!.body.x;
    expect(Math.abs(shift)).toBeLessThanOrEqual(4);
    expect([...a.fruits].sort()).toEqual(['apfel', 'apfel', 'limette', 'zitrone', 'zitrone']);
    const orders = Array.from({ length: 20 }, (_, seed) => createGame(seed).fruits.join());
    expect(new Set(orders).size).toBeGreaterThan(5);
  });

  it('jeder Aufbau hat 3 oder 4 Zwerge', () => {
    for (let level = 0; level < LEVELS.length; level += 1) {
      expect([3, 4]).toContain(gnomesLeft(createGame(level)));
    }
  });

  it('die Limette ist schneller als der Apfel', () => {
    const flat = { angle: 0, power: 100 };
    expect(launch('limette', flat).vx).toBeGreaterThan(launch('apfel', flat).vx);
  });

  it('während ein Schuss fliegt, gibt es keinen zweiten; ohne Flug steht die Zeit', () => {
    const game = createGame(0);
    expect(tick(game)).toBe(false);
    expect(shoot(game, SHOT)).toBe(true);
    expect(shoot(game, SHOT)).toBe(false);
    while (tick(game));
    expect(game.ticks).toBeLessThanOrEqual(MAX_TICKS);
    expect(game.shots).toEqual([SHOT]);
  });

  it('unmögliche Schüsse werden nicht angenommen', () => {
    const game = createGame(0);
    for (const bad of [
      { angle: 851, power: 1 },
      { angle: -101, power: 1 },
      { angle: 0, power: 101 },
      { angle: 0.5, power: 1 },
    ]) {
      expect(shoot(game, bad)).toBe(false);
    }
  });

  it('nach fünf Schüssen ist Schluss', () => {
    const game = createGame(0);
    for (let i = 0; i < MAX_SHOTS; i += 1) expect(runShot(game, { angle: 0, power: 0 })).toBe(true);
    expect(isOver(game)).toBe(true);
    expect(runShot(game, SHOT)).toBe(false);
  });

  it('1000 je Zwerg, 50 je Kiste, 500 je übrigem Schuss, wenn alle liegen', () => {
    const game = createGame(0);
    expect(points(game)).toBe(0);
    for (const piece of game.pieces) piece.down = piece.kind === 'zwerg';
    expect(points(game)).toBe(3 * 1000 + 5 * 500);
    game.pieces.find((p) => p.kind === 'kiste')!.down = true;
    game.pieces.find((p) => p.kind === 'brett')!.down = true;
    expect(points(game)).toBe(3000 + 2500 + 50);
    game.pieces.find((p) => p.kind === 'zwerg')!.down = false;
    expect(points(game)).toBe(2000 + 50);
  });
});

describe('Zwerge', () => {
  /** Ein schwacher Schuss daneben; der erste Zwerg wird vorher verstellt. */
  function after(change: (body: Body) => void) {
    const game = createGame(0);
    const gnome = game.pieces.find((p) => p.kind === 'zwerg')!;
    change(gnome.body);
    shoot(game, { angle: -100, power: 0 });
    let early = false;
    while (tick(game)) early ||= gnome.down;
    return { down: gnome.down, early };
  }
  const tilt = (degrees: number) => (body: Body) => setAngle(body, (degrees * Math.PI) / 180);

  it('zählt ab 30 Grad Neigung, aber erst am Ende des Schusses', () => {
    expect(after(tilt(35))).toEqual({ down: true, early: false });
    expect(after(tilt(-35)).down).toBe(true);
    expect(after(tilt(25)).down).toBe(false);
    expect(after(tilt(360)).down).toBe(false);
  });

  it('zählt, wenn er mehr als 5 cm tiefer steht als am Anfang', () => {
    expect(after((body) => (body.y -= 6)).down).toBe(true);
    expect(after((body) => (body.y -= 4)).down).toBe(false);
  });

  it('zählt, sobald er vom Tisch ist', () => {
    expect(after((body) => (body.gone = true)).down).toBe(true);
  });
});

describe('Aufbauten sind fair', () => {
  it('jeder ist in höchstens vier Schüssen zu lösen', RECHENZEIT, () => {
    expect(SOLUTIONS).toHaveLength(2 * LEVELS.length);
    for (const { seed, log } of SOLUTIONS) {
      expect(log.split(',').length, `Startzahl ${seed}`).toBeLessThanOrEqual(4);
      expect(score(seed, log), `Startzahl ${seed}`).toBeGreaterThanOrEqual(3000 + 500);
    }
  });

  it('keiner fällt mit einem beliebigen Schuss', RECHENZEIT, () => {
    LEVELS.forEach(({ name }, level) => {
      const clears = BLIND.filter((shot) => {
        const game = createGame(level);
        runShot(game, shot);
        return gnomesLeft(game) === 0;
      });
      expect(clears.length / BLIND.length, name).toBeLessThanOrEqual(0.34);
    });
  });
});
