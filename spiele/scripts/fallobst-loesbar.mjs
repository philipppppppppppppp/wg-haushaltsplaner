/*
 * Sucht für jeden Aufbau eine Lösung in höchstens vier Schüssen (grobes Raster über Winkel und
 * Kraft, die drei besten Stände bleiben) und schreibt sie als Testdaten fest.
 * Vorher misst es je Aufbau, wie viele Schüsse eines Rasters schon mit dem ersten alle Zwerge
 * umwerfen (je Obstsorte, das Schlechteste zählt). Mehr als 3 % ist zu leicht.
 * Aufruf (im Ordner spiele, nach npm run build): node scripts/fallobst-loesbar.mjs [--nur-messen]
 */
import { writeFileSync } from 'node:fs';
import { createGame, encode, gnomesLeft, LEVELS, points, runShot } from '../dist/fallobst/index.js';

const BEAM = 3;
const SHOTS = 4;
const grid = [];
for (let angle = -50; angle <= 650; angle += 40) {
  for (let power = 40; power <= 100; power += 5) grid.push({ angle, power });
}

const EASY = 0.03;
const wide = [];
for (let angle = -90; angle <= 840; angle += 30) {
  for (let power = 40; power <= 100; power += 5) wide.push({ angle, power });
}

/** Anteil der ersten Schüsse, die alles umwerfen, für die schlechteste Obstsorte. */
function oneShot(level) {
  const seeds = new Map();
  for (let seed = level; seeds.size < 3; seed += LEVELS.length) {
    const fruit = createGame(seed).fruits[0];
    if (!seeds.has(fruit)) seeds.set(fruit, seed);
  }
  return Math.max(
    ...[...seeds.values()].map(
      (seed) => wide.filter((shot) => gnomesLeft(play(seed, [shot])) === 0).length / wide.length,
    ),
  );
}

function play(seed, shots) {
  const game = createGame(seed);
  for (const shot of shots) runShot(game, shot);
  return game;
}

/** Die besten Folgen mit einem Schuss mehr. */
function extend(seed, beam) {
  const next = beam.flatMap(({ shots }) =>
    grid.map((shot) => {
      const game = play(seed, [...shots, shot]);
      const tilt = game.pieces
        .filter((p) => p.kind === 'zwerg')
        .reduce((sum, p) => sum + Math.min(1, Math.abs(p.body.a)), 0);
      const rank = -10000 * gnomesLeft(game) + 100 * tilt + points(game) / 100;
      return { shots: [...shots, shot], left: gnomesLeft(game), rank };
    }),
  );
  return next.sort((a, b) => b.rank - a.rank).slice(0, BEAM);
}

function solve(seed) {
  let beam = [{ shots: [] }];
  for (let n = 0; n < SHOTS; n += 1) {
    beam = extend(seed, beam);
    if (beam[0].left === 0) return encode(beam[0].shots);
  }
  return null;
}

let easy = 0;
for (const [level, { name }] of LEVELS.entries()) {
  const share = oneShot(level);
  if (share > EASY) easy += 1;
  console.log(level, name, `${(100 * share).toFixed(1)} % mit einem Schuss`);
}
console.log(`${easy} Aufbauten über ${100 * EASY} %`);
if (process.argv.includes('--nur-messen')) process.exit(easy ? 1 : 0);
if (easy) process.exit(1);

const found = LEVELS.map(({ name }, level) => {
  const logs = [level, level + LEVELS.length].map((seed) => ({ seed, log: solve(seed) }));
  console.log(level, name, logs.map((entry) => entry.log ?? 'UNGELÖST').join('  '));
  return logs;
});
if (found.flat().some((entry) => !entry.log)) process.exit(1);
const lines = found.flat().map(({ seed, log }) => `  { seed: ${seed}, log: '${log}' },`);
writeFileSync(
  new URL('../src/fallobst/solutions.fixture.ts', import.meta.url),
  `/* Erzeugt mit scripts/fallobst-loesbar.mjs: je Aufbau zwei Lösungen. Nicht von Hand ändern. */
export const SOLUTIONS: readonly { seed: number; log: string }[] = [
${lines.join('\n')}
];
`,
);
