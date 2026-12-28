/*
 * Sucht hängende und zappelnde Figuren: Keine laufende Figur darf 3 s lang keine 0,5 Fach
 * vorankommen, außer Gegner im Kampf stehen im Weg. 200 Zufallspartien (beide Seiten), das Raster
 * aus Kanonenplätzen und der Gegnerfall aus der QA-Prüfung.
 * Aufruf (im Ordner spiele, nach npm run build): node scripts/troedel-haenger.mjs
 */
import {
  canPlace,
  CARDS,
  COIN,
  createMatch,
  handOf,
  place,
  step,
} from '../dist/troedelschlacht/index.js';
import { fits, play, spawn } from '../dist/troedelschlacht/setzen.js';
import { createRng } from '../dist/lib/rng.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** 3 s lang nie weiter als ein halbes Fach vom Ausgangspunkt. */
const hangs = (t) => t.every((p) => dist(t[0], p) < 500);
/** Netto kaum vorangekommen und dabei oft umgekehrt. */
const fidgets = (t) => {
  let turns = 0;
  for (let i = 2; i < t.length; i++) {
    const a = t[i - 2],
      b = t[i - 1],
      c = t[i];
    if ((b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y) < 0) turns++;
  }
  // Wer mehr als ein Fach weit war und zurückkommt, ist nicht festgefahren (Ziel gefallen, umgekehrt).
  return dist(t[0], t[60]) < 500 && turns >= 6 && t.every((p) => dist(t[0], p) < 1000);
};
function watcher() {
  const tracks = new Map();
  const bad = [];
  return {
    bad,
    check(m) {
      for (const f of m.figures) {
        if (f.state !== 'walk' || f.deploy > 0) {
          tracks.delete(f.id);
          continue;
        }
        const t = tracks.get(f.id) ?? [];
        tracks.set(f.id, t);
        const fought = m.figures.some(
          (o) =>
            o.side !== f.side &&
            o.state === 'attack' &&
            dist(o, f) <= CARDS[o.kind].radius + CARDS[f.kind].radius + 600,
        );
        t.push({ x: f.x, y: f.y, fought });
        if (t.length > 61) t.shift();
        if (t.length === 61 && (hangs(t) || fidgets(t)) && !t.some((p) => p.fought)) {
          bad.push({
            seed: m.seed,
            step: m.step,
            id: f.id,
            kind: f.kind,
            side: f.side,
            x: f.x,
            y: f.y,
          });
          tracks.delete(f.id);
        }
      }
    },
  };
}
const bad = [];
const spot = (rng, side) => ({
  x: rng.below(37) * 500,
  y: side ? 17000 + rng.below(31) * 500 : rng.below(31) * 500,
});
for (let seed = 1; seed <= 200; seed++) {
  const m = createMatch(seed),
    rng = createRng(seed * 7919),
    w = watcher();
  if (seed % 2 === 0) m.bot.readyAt = 1e9;
  while (!m.end) {
    for (const side of seed % 2 === 0 ? [0, 1] : [0]) {
      if (m.step % 25 !== side * 7) continue;
      const slot = rng.below(3),
        at = spot(rng, side);
      if (side === 0) place(m, slot, at.x, at.y);
      else play(m, 1, slot, at);
    }
    step(m);
    w.check(m);
  }
  bad.push(...w.bad);
}
console.log('Zufallspartien 200:', bad.length, JSON.stringify(bad.slice(0, 5)));
// Raster: Kanone an den schlimmsten erlaubten Stellen, Figur an vielen Stellen links unten bzw. spiegelbildlich.
let runs = 0;
const grid = [];
const cannons = [
  [3500, 13000],
  [4500, 13000],
  [6000, 14300],
  [1000, 13000],
  [6500, 1000],
  [11500, 1000],
  [3500, 4500],
  [3500, 8500],
  [6000, 2500],
];
for (const [cx, cy] of cannons)
  for (const kind of ['katze', 'pferd', 'elefant', 'enten'])
    for (const side of [0, 1])
      for (let x = 1000; x <= 9000; x += 1000)
        for (let y = 500; y <= 12500; y += 1000) {
          const m = createMatch(1);
          m.bot.readyAt = 1e9;
          const my = (v) => (side ? 32000 - v : v);
          if (
            !fits(m, side, 'kanone', { x: cx, y: my(cy) }) ||
            !fits(m, side, kind, { x, y: my(y) })
          )
            continue;
          runs++;
          spawn(m, side, 'kanone', { x: cx, y: my(cy) });
          spawn(m, side, kind, { x, y: my(y) });
          for (const c of m.clocks) if (c.side !== side) c.hp = 1e9;
          const w = watcher();
          for (let i = 0; i < 400; i++) {
            step(m);
            w.check(m);
          }
          if (w.bad.length) grid.push({ cx, cy, kind, side, x, y, at: w.bad[0] });
        }
console.log('Raster', runs, 'Läufe:', grid.length, JSON.stringify(grid.slice(0, 5)));
// Gegner-Fall aus dem Bericht: immer die teuerste Karte links direkt an die Brücke.
const own = [];
for (let seed = 79180; seed <= 79200; seed++) {
  const m = createMatch(seed),
    w = watcher();
  while (!m.end) {
    if (m.step % 20 === 0) {
      const hand = handOf(m, 0);
      const slot = [0, 1, 2]
        .filter((s) => m.players[0].coins >= CARDS[hand[s]].cost * COIN)
        .sort((a, b) => CARDS[hand[b]].cost - CARDS[hand[a]].cost)[0];
      if (slot !== undefined) {
        const y = [14000, 13000, 11000].find((v) => canPlace(m, slot, 3500, v));
        if (y) place(m, slot, 3500, y);
      }
    }
    step(m);
    w.check(m);
  }
  own.push(...w.bad);
}
console.log('Gegnerfall 21 Partien:', own.length, JSON.stringify(own.slice(0, 5)));

process.exitCode = bad.length || grid.length || own.length ? 1 : 0;
