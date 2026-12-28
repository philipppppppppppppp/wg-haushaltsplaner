/*
 * Beweist, dass die Bahn fahrbar ist: Eine Strahlsuche über Halten und Loslassen in Schritten
 * von 0,1 s fährt jedes Teil, jede Nachbarschaft und 20 ganze Fahrten (mindestens 8
 * Überschläge) ohne Sturz ins Ziel. Die gefundenen Protokolle werden Testdaten. Dazu schreibt
 * es die Strecken als JSON für die Bilder.
 * Aufruf (im Ordner spiele, nach npm run build): node scripts/ueberschlag-fahrbar.mjs
 */
import { writeFileSync } from 'node:fs';
import {
  BODY_LENGTH,
  BUMPER,
  ROOF_HEIGHT,
  ROOF_POINTS,
  WHEEL_RADIUS,
  WHEELBASE,
} from '../dist/ueberschlag/auto.js';
import { FINISH_AT, FINISH_LENGTH, START_LENGTH } from '../dist/ueberschlag/bahn.js';
import { encode } from '../dist/ueberschlag/log.js';
import { cloneRide, createRide, createRideOn, flipCount, step } from '../dist/ueberschlag/rules.js';
import { PIECE_LENGTH, PIECES } from '../dist/ueberschlag/strecken.js';

const SEEDS = 20;
const FLIPS_WANTED = 8;
/** 0,1 s je Entscheidung. */
const CHUNK = 12;
const TAU = 2 * Math.PI;

function advance(ride, hold) {
  const next = cloneRide(ride);
  for (let i = 0; i < CHUNK; i += 1) step(next, hold);
  return next;
}

/** Vorwärts ist gut, Überschläge sind besser, auch die, die noch nicht gelandet sind. */
const rank = (ride, flipWeight) =>
  ride.x +
  flipWeight * flipCount(ride) +
  (ride.car.air ? (flipWeight / 10) * Math.min(ride.turned, TAU) : 0);

/** Fast gleiche Lagen zählen nur einmal, sonst füllt eine den ganzen Strahl. */
const kind = (ride) =>
  [
    Math.floor(ride.x / 2),
    Math.floor(ride.y / 2),
    Math.round(ride.angle * 5),
    Math.floor(ride.car.front.vx / 12),
    Math.floor(ride.car.front.vy / 12),
    flipCount(ride),
  ].join();

function search(start, width, flipWeight) {
  let beam = [start];
  while (beam.length) {
    const best = new Map();
    for (const next of beam.flatMap((ride) => [advance(ride, true), advance(ride, false)])) {
      if (next.end === 'ziel') return next;
      if (next.end) continue;
      const key = kind(next);
      if (!best.has(key) || rank(best.get(key), flipWeight) < rank(next, flipWeight)) {
        best.set(key, next);
      }
    }
    beam = [...best.values()]
      .sort((a, b) => rank(b, flipWeight) - rank(a, flipWeight))
      .slice(0, width);
  }
  return null;
}

function solve(name, start, flipWeight) {
  const ride = search(start, 40, flipWeight) ?? search(start, 200, flipWeight);
  if (!ride) throw new Error(`Nicht fahrbar: ${name}`);
  return ride;
}

const ids = PIECES.map((piece) => piece.id);
const groups = [...ids.map((id) => [id]), ...ids.flatMap((a) => ids.filter((b) => b !== a).map((b) => [a, b]))];
const parts = groups.map((pieces) => ({
  pieces,
  log: encode(solve(pieces.join(' + '), createRideOn(pieces), 0)),
}));
console.log(`${ids.length} Teile und ${parts.length - ids.length} Nachbarschaften fahrbar`);

const rides = Array.from({ length: SEEDS }, (_, i) => {
  const seed = i + 1;
  const ride = solve(`seed ${seed}`, createRide(seed), 60);
  const flips = flipCount(ride);
  if (flips < FLIPS_WANTED) throw new Error(`seed ${seed}: nur ${flips} Überschläge`);
  const seconds = (ride.steps / 120).toFixed(1);
  console.log(`seed ${seed}: ${ride.score} Punkte, ${flips} Überschläge, ${seconds} s`);
  const { score, x, y, angle } = ride;
  return { seed, log: encode(ride), score, flips, x, y, angle };
});

const list = (entries) => entries.map((entry) => `  ${JSON.stringify(entry)},`).join('\n');
writeFileSync(
  new URL('../src/ueberschlag/solutions.fixture.ts', import.meta.url),
  `/* Erzeugt mit scripts/ueberschlag-fahrbar.mjs. Nicht von Hand ändern. */
export const PARTS: readonly { pieces: readonly string[]; log: string }[] = [
${list(parts)}
];

export const RIDES: readonly {
  seed: number;
  log: string;
  score: number;
  flips: number;
  x: number;
  y: number;
  angle: number;
}[] = [
${list(rides)}
];
`,
);

const data = {
  einheit: 'cm, y nach oben, x je Teil ab der linken Kante',
  teilLaenge: PIECE_LENGTH,
  start: { laenge: START_LENGTH },
  ziel: { laenge: FINISH_LENGTH, linieBei: FINISH_AT },
  auto: {
    radstand: WHEELBASE,
    radradius: WHEEL_RADIUS,
    laenge: BODY_LENGTH,
    dachHoehe: ROOF_HEIGHT,
    dachPunkte: ROOF_POINTS,
    stossstange: { abstand: BUMPER.along, hoehe: BUMPER.up, radius: BUMPER.radius },
  },
  teile: PIECES,
};
// Jeder Linienzug in einer Zeile, damit die Datei lesbar bleibt.
const json = JSON.stringify(data, null, 2).replace(
  /\[\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]/g,
  '[$1, $2]',
);
writeFileSync(
  new URL('../../docs/design/spiele/render/ueberschlag-strecken.json', import.meta.url),
  `${json}\n`,
);
