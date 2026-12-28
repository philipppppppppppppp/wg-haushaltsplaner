/* Niemand hängt oder zappelt. Die lange Fassung: scripts/troedel-haenger.mjs. */
import { createRng } from '../lib/rng.js';
import { distance, type Point } from './feld.js';
import { CARDS, type CardId } from './karten.js';
import { place, step } from './rules.js';
import { fits, play, spawn } from './setzen.js';
import { createMatch, type Figure, type Match, type Side } from './state.js';

/** 3 s. */
const WINDOW = 61;

type Spot = Point & { fought: boolean };

const hangs = (track: Spot[]) => {
  const start = track[0] as Spot;
  if (track.every((p) => distance(start, p) < 500)) return true;
  // Zappeln: in der Nähe geblieben und dabei oft umgekehrt.
  let turns = 0;
  for (let i = 2; i < track.length; i++) {
    const [a, b, c] = [track[i - 2], track[i - 1], track[i]] as [Spot, Spot, Spot];
    if ((b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y) < 0) turns++;
  }
  const end = track[track.length - 1] as Spot;
  return turns >= 6 && distance(start, end) < 500 && track.every((p) => distance(start, p) < 1000);
};

/** Ein kämpfender Gegner besetzt den Weg. */
const foughtAt = (match: Match, figure: Figure) =>
  match.figures.some(
    (o) =>
      o.side !== figure.side &&
      o.state === 'attack' &&
      distance(o, figure) <= CARDS[o.kind].radius + CARDS[figure.kind].radius + 600,
  );

/** Meldet laufende Figuren, die festhängen, ohne dass ein Gegner im Kampf im Weg steht. */
function watcher() {
  const tracks = new Map<number, Spot[]>();
  const stuck: string[] = [];
  const check = (match: Match) => {
    for (const figure of match.figures) {
      if (figure.state !== 'walk' || figure.deploy > 0) {
        tracks.delete(figure.id);
        continue;
      }
      const track = tracks.get(figure.id) ?? [];
      tracks.set(figure.id, track);
      track.push({ x: figure.x, y: figure.y, fought: foughtAt(match, figure) });
      if (track.length > WINDOW) track.shift();
      if (track.length === WINDOW && !track.some((p) => p.fought) && hangs(track)) {
        stuck.push(`${match.seed}/${match.step}: ${figure.kind} bei ${figure.x},${figure.y}`);
        tracks.delete(figure.id);
      }
    }
  };
  return { stuck, check };
}

/** Setzpunkte links auf dem eigenen Tisch. */
const spots = (): Point[] =>
  [1000, 3000, 5000, 7000, 9000].flatMap((x) =>
    [500, 3500, 6500, 9500, 12500].map((y) => ({ x, y })),
  );

/** Eine Figur läuft bei stehender Kanone los; die Punkte sind aus Sicht ihrer Seite. */
function pass(side: Side, cannon: Point, kind: CardId, at: Point): string[] {
  const match = createMatch(1);
  match.bot.readyAt = 1e9;
  const own = ({ x, y }: Point) => ({ x, y: side ? 32000 - y : y });
  const watch = watcher();
  if (!fits(match, side, 'kanone', own(cannon)) || !fits(match, side, kind, own(at))) return [];
  spawn(match, side, 'kanone', own(cannon));
  spawn(match, side, kind, own(at));
  for (const clock of match.clocks) if (clock.side !== side) clock.hp = 1e9;
  for (let i = 0; i < 400; i++) {
    step(match);
    watch.check(match);
  }
  return watch.stuck;
}

describe('Wege', () => {
  it('lässt in Zufallspartien beider Seiten niemanden hängen', { timeout: 60_000 }, () => {
    const { stuck, check } = watcher();
    // Darunter die Startzahlen, bei denen während der Arbeit Figuren hängen blieben.
    for (const seed of [1, 2, 17, 33, 46, 85, 94, 187]) {
      const match = createMatch(seed);
      const rng = createRng(seed * 7919);
      // Gerade Startzahlen spielen beide Seiten zufällig, ungerade gegen den Rechner.
      if (seed % 2 === 0) match.bot.readyAt = 1e9;
      while (!match.end) {
        for (const side of seed % 2 === 0 ? ([0, 1] as const) : ([0] as const)) {
          if (match.step % 25 !== side * 7) continue;
          const slot = rng.below(3);
          const x = rng.below(37) * 500;
          const y = (side ? 17000 : 0) + rng.below(31) * 500;
          if (side === 0) place(match, slot, x, y);
          else play(match, 1, slot, { x, y });
        }
        step(match);
        check(match);
      }
    }
    expect(stuck).toEqual([]);
  });

  it('führt an Kanonen und Uhren vorbei', { timeout: 60_000 }, () => {
    const cannons = [
      [3500, 13000],
      [4500, 13000],
      [1000, 13000],
      [6500, 1000],
      [3500, 4500],
      [6000, 2500],
    ] as const;
    const stuck: string[] = [];
    for (const [cx, cy] of cannons) {
      for (const kind of ['katze', 'elefant', 'enten'] as CardId[]) {
        for (const side of [0, 1] as Side[]) {
          for (const at of spots()) stuck.push(...pass(side, { x: cx, y: cy }, kind, at));
        }
      }
    }
    expect(stuck).toEqual([]);
  });

  it('hält die Zufahrten zu den Brettern von Kanonen frei', () => {
    const match = createMatch(1);
    expect(fits(match, 0, 'kanone', { x: 3500, y: 14000 })).toBe(false);
    expect(fits(match, 0, 'kanone', { x: 14500, y: 13500 })).toBe(false);
    expect(fits(match, 1, 'kanone', { x: 3500, y: 18000 })).toBe(false);
    expect(fits(match, 0, 'kanone', { x: 3500, y: 12500 })).toBe(true);
    expect(fits(match, 0, 'kanone', { x: 8000, y: 14000 })).toBe(true);
    expect(fits(match, 0, 'katze', { x: 3500, y: 14000 })).toBe(true);
  });
});
