import { BRIDGE_HALF, BRIDGES, distance, inGap, walkable } from './feld.js';
import { CARD_IDS, CARDS, type CardId } from './karten.js';
import { canPlace, place, points, step } from './rules.js';
import { spawn } from './setzen.js';
import {
  cloneMatch,
  COIN,
  coinsOf,
  createMatch,
  handOf,
  MAX_STEPS,
  nextCardOf,
  radiusOf,
  type Clock,
  type Match,
} from './state.js';

/** Rechnet ganze Partien: unter Abdeckung und auf langsamen Rechnern mehr als 5 s möglich. */
const RECHENZEIT = { timeout: 30_000 };

/** Eine Partie ohne Rechengegner. */
function quiet(seed = 1): Match {
  const match = createMatch(seed);
  match.bot.readyAt = MAX_STEPS + 1;
  return match;
}

const run = (match: Match, steps: number) => {
  for (let i = 0; i < steps && !match.end; i++) step(match);
};

/** Setzt alle paar Sekunden die erste bezahlbare Karte auf wechselnde Bahnen. */
function playOut(seed: number, check: (match: Match) => void = () => {}): Match {
  const match = createMatch(seed);
  let lane = 0;
  while (!match.end) {
    if (match.step % 60 === 0) {
      const spots = [13000, 11000];
      const x = BRIDGES[lane] as number;
      const slot = [0, 1, 2].find((s) => spots.some((y) => canPlace(match, s, x, y)));
      if (slot !== undefined) {
        place(match, slot, x, spots.find((y) => canPlace(match, slot, x, y)) as number);
        lane = 1 - lane;
      }
    }
    step(match);
    check(match);
  }
  return match;
}

describe('Start und Kleingeld', () => {
  it('beginnt mit 5 Kleingeld, drei Handkarten und sechs Uhren', () => {
    const match = createMatch(7);
    expect(coinsOf(match, 0)).toBe(5);
    expect(coinsOf(match, 1)).toBe(5);
    expect(handOf(match, 0)).toHaveLength(3);
    expect(new Set(match.players[0].deck).size).toBe(6);
    expect(match.clocks.map((c) => c.id)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('gibt alle 2,4 s eins, am Ende alle 1,2 s, höchstens 10', () => {
    const match = quiet();
    match.players[0].coins = 0;
    run(match, 47);
    expect(coinsOf(match, 0)).toBe(0);
    run(match, 1);
    expect(coinsOf(match, 0)).toBe(1);
    run(match, 1000);
    expect(coinsOf(match, 0)).toBe(10);
    match.step = 1800;
    match.players[0].coins = 0;
    run(match, 24);
    expect(match.players[0].coins).toBe(COIN);
  });

  it('schiebt die gespielte Karte ans Ende und zieht die nächste nach', () => {
    const match = quiet(3);
    match.players[0].coins = 10 * COIN;
    const [first] = handOf(match, 0) as [CardId];
    const next = nextCardOf(match, 0);
    expect(place(match, 0, 3500, 10000)).toBe(true);
    expect(handOf(match, 0)[0]).toBe(next);
    expect(match.players[0].deck[5]).toBe(first);
  });
});

describe('Setzen', () => {
  const rich = () => {
    const match = quiet();
    match.players[0].coins = 10 * COIN;
    return match;
  };

  it('erlaubt nur die eigene Hälfte und keine Uhren', () => {
    const match = rich();
    expect(canPlace(match, 0, 9000, 10000)).toBe(true);
    expect(canPlace(match, 0, 9000, 16000)).toBe(false);
    expect(canPlace(match, 0, 9000, 20000)).toBe(false);
    expect(canPlace(match, 0, 3500, 6500)).toBe(false);
    expect(canPlace(match, 0, 9000, 2500)).toBe(false);
    expect(canPlace(match, 0, 0, 10000)).toBe(false);
    expect(canPlace(match, 3, 9000, 10000)).toBe(false);
    expect(place(match, 0, 9000, 20000)).toBe(false);
    expect(match.inputs).toHaveLength(0);
  });

  it('lehnt unbezahlbare Karten und Einsätze nach dem Ende ab', () => {
    const match = rich();
    match.players[0].coins = 0;
    expect(canPlace(match, 0, 9000, 10000)).toBe(false);
    match.players[0].coins = 10 * COIN;
    match.end = 'zeit';
    expect(place(match, 0, 9000, 10000)).toBe(false);
  });

  it('braucht 1 s zum Aufstellen', () => {
    const match = quiet();
    spawn(match, 0, 'katze', { x: 9000, y: 10000 });
    run(match, 20);
    expect(match.figures[0]).toMatchObject({ state: 'deploy', y: 10000 });
    run(match, 1);
    expect(match.figures[0]?.state).toBe('walk');
  });
});

describe('Wege', () => {
  it.each(['elefant', 'pferd', 'katze', 'enten'] as const)(
    '%s läuft über die nähere Brücke zum Wecker der Bahn',
    (card) => {
      const match = quiet();
      spawn(match, 0, card, { x: 6500, y: 12000 });
      const crossed: number[] = [];
      for (let i = 0; i < 700 && !match.end; i++) {
        step(match);
        for (const f of match.figures) if (inGap(f.y)) crossed.push(f.x);
      }
      expect(crossed.length).toBeGreaterThan(0);
      expect(crossed.every((x) => Math.abs(x - BRIDGES[0]) <= BRIDGE_HALF)).toBe(true);
      expect((match.clocks[3] as Clock).hp).toBeLessThan(1400);
    },
  );

  it('niemand steht je in der Lücke oder in einer stehenden Uhr', RECHENZEIT, () => {
    const wrong: string[] = [];
    for (let seed = 1; seed <= 12; seed++) {
      playOut(seed, (match) => {
        for (const f of match.figures) {
          if (!walkable(f)) wrong.push(`Lücke ${seed}/${match.step} ${f.kind}`);
          for (const c of match.clocks) {
            if (c.hp > 0 && distance(f, c) < radiusOf(c) + radiusOf(f) - 2) {
              wrong.push(`Uhr ${seed}/${match.step} ${f.kind} ${c.id}`);
            }
          }
        }
      });
    }
    expect(wrong).toEqual([]);
  });

  it('geht um Uhren und Kanonen herum', () => {
    const match = quiet();
    spawn(match, 0, 'katze', { x: 9000, y: 800 });
    spawn(match, 1, 'kanone', { x: 3500, y: 19000 });
    spawn(match, 0, 'elefant', { x: 3500, y: 12000 });
    run(match, 250);
    expect(match.figures.find((f) => f.kind === 'katze')?.y).toBeGreaterThan(6000);
    expect(match.figures.find((f) => f.kind === 'elefant')?.y).toBeGreaterThan(20000);
  });
});

describe('Kampf', () => {
  it('lässt den Elefanten Figuren übergehen', () => {
    const match = quiet();
    spawn(match, 0, 'elefant', { x: 3500, y: 13000 });
    spawn(match, 1, 'katze', { x: 3500, y: 18000 });
    run(match, 100);
    expect(match.figures.find((f) => f.kind === 'elefant')?.target).toBe(4);
  });

  it('verdoppelt den ersten Schlag des Pferdes nach einem Anlauf', () => {
    const match = quiet();
    spawn(match, 0, 'pferd', { x: 3500, y: 13000 });
    const damages: number[] = [];
    for (let i = 0; i < 400; i++) {
      step(match);
      for (const e of match.events) if (e.type === 'hit') damages.push(e.damage);
    }
    expect(damages.slice(0, 2)).toEqual([220, 110]);
  });

  it('lässt die Mausefalle einmal auf alles in der Nähe schnappen', () => {
    const match = quiet();
    spawn(match, 0, 'falle', { x: 9000, y: 14000 });
    run(match, 20);
    spawn(match, 1, 'enten', { x: 9000, y: 18000 });
    for (const duck of match.figures.slice(1)) duck.y = 14000 + (duck.y - 18000);
    run(match, 1);
    expect(match.events.some((e) => e.type === 'snap')).toBe(true);
    expect(match.figures).toHaveLength(0);
  });

  it('lässt Kanone und Falle nach 25 s verschwinden', () => {
    const match = quiet();
    spawn(match, 0, 'kanone', { x: 9000, y: 10000 });
    spawn(match, 0, 'falle', { x: 9000, y: 12000 });
    run(match, 519);
    expect(match.figures).toHaveLength(2);
    run(match, 1);
    expect(match.figures).toHaveLength(0);
  });

  it('weckt die Tischuhr erst nach Treffer oder gefallenem Wecker', () => {
    const match = quiet();
    spawn(match, 1, 'katze', { x: 9000, y: 18000 });
    const cat = match.figures[0] as Match['figures'][number];
    Object.assign(cat, { y: 7500, deploy: 1000 });
    const clock = match.clocks[2] as Clock;
    (match.clocks[0] as Clock).hp = 1400;
    run(match, 30);
    expect(clock.lastAttack).toBe(-1);
    (match.clocks[0] as Clock).hp = 0;
    run(match, 30);
    expect(clock.lastAttack).toBeGreaterThan(0);
  });
});

describe('Ende und Punkte', () => {
  it('gibt für sofortiges Beenden 0', () => {
    expect(points(createMatch(1))).toBe(0);
  });

  it('zählt Wecker, Schaden und eigene Uhren erst nach voller Zeit', () => {
    const match = quiet();
    (match.clocks[3] as Clock).hp = 0;
    (match.clocks[4] as Clock).hp = 700;
    expect(points(match)).toBe(1250);
    match.step = MAX_STEPS - 1;
    step(match);
    expect(match.end).toBe('zeit');
    expect(points(match)).toBe(1850);
  });

  it('endet sofort mit der Tischuhr und zählt die übrigen Sekunden', () => {
    const match = quiet();
    (match.clocks[5] as Clock).hp = 0;
    step(match);
    expect(match.end).toBe('sieg');
    expect(points(match)).toBe(3000 + 1190 + 600);
    const before = match.step;
    step(match);
    expect(match.step).toBe(before);
  });

  it('zählt die eigenen Uhren nicht, wenn die eigene Tischuhr fiel', () => {
    const match = quiet();
    (match.clocks[2] as Clock).hp = 0;
    step(match);
    expect(match.end).toBe('niederlage');
    expect(points(match)).toBe(0);
  });

  it('verliert, wer nichts tut', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const match = createMatch(seed);
      run(match, MAX_STEPS);
      expect(match.end).toBe('niederlage');
      expect(points(match)).toBe(0);
    }
  });
});

describe('Gleichheit', () => {
  it('rechnet dieselbe Partie auf die Stelle gleich, auch aus einer Kopie', () => {
    const a = createMatch(42);
    run(a, 700);
    const b = cloneMatch(a);
    run(a, MAX_STEPS);
    run(b, MAX_STEPS);
    expect(b).toEqual(a);
  });

  it('lässt die Kopie das Original nicht ändern', () => {
    const a = createMatch(42);
    run(a, 300);
    const before = JSON.stringify(a);
    run(cloneMatch(a), 300);
    expect(JSON.stringify(a)).toBe(before);
  });

  it('kommt für feste Startzahlen auf feste Endwerte', () => {
    const results = [1, 2, 3].map((seed) => {
      const match = playOut(seed);
      return [match.end, match.step, points(match), match.clocks.map((c) => c.hp).join(',')];
    });
    expect(results).toMatchSnapshot();
  });
});

/** Zwei Karten treffen sich mitten auf dem Tisch; wer hat am Ende noch Leben übrig? */
function duel(left: CardId, right: CardId): string {
  const match = quiet();
  spawn(match, 0, left, { x: 9000, y: 11500 });
  spawn(match, 1, right, { x: 9000, y: 20500 });
  for (const f of match.figures) f.y = f.side === 0 ? f.y : f.y - 7000;
  const rest = (side: number, card: CardId) =>
    match.figures
      .filter((f) => f.side === side)
      .reduce((sum, f) => sum + f.hp, 0) /
    (CARDS[card].hp * CARDS[card].count);
  for (let i = 0; i < 240; i++) {
    step(match);
    if (new Set(match.figures.map((f) => f.side)).size < 2) break;
  }
  const [a, b] = [rest(0, left), rest(1, right)];
  if (a > 0 && b > 0) return 'offen';
  if (a === 0 && b === 0) return 'beide weg';
  return `${a > 0 ? 'links' : 'rechts'} ${Math.round(100 * Math.max(a, b))}`;
}

describe('jede Karte gegen jede', () => {
  it('ergibt die festgehaltene Tabelle', () => {
    const table = CARD_IDS.map((left) => [left, ...CARD_IDS.map((right) => duel(left, right))]);
    expect(table).toMatchSnapshot();
  });
});
