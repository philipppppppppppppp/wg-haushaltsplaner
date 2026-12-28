/*
 * Wie schwer ist Überschlag? Ein einfacher Bot fährt 20 Bahnen wie ein Mensch ohne Überschläge:
 * am Boden halten, in der Luft loslassen, jeweils 0,15 s nach dem, was er sieht.
 * Aufruf (im Ordner spiele, nach npm run build): node scripts/ueberschlag-bot.mjs [Verzögerung s]
 */
import { createRide, step } from '../dist/ueberschlag/rules.js';

const SEEDS = 20;
const delay = Math.round(Number(process.argv[2] ?? 0.15) * 120);

function drive(seed) {
  const ride = createRide(seed);
  const seen = [];
  while (!ride.end) {
    seen.push(ride.car.air === 0);
    step(ride, seen[Math.max(0, seen.length - 1 - delay)]);
  }
  return ride;
}

const shares = [];
const ends = {};
for (let seed = 1; seed <= SEEDS; seed += 1) {
  const ride = drive(seed);
  const share = Math.min(1, ride.best / ride.track.finish);
  shares.push(share);
  ends[ride.end] = (ends[ride.end] ?? 0) + 1;
  console.log(`seed ${seed}: ${(share * 100).toFixed(0)} %, ${ride.end}, ${ride.score} Punkte`);
}
const sorted = shares.toSorted((a, b) => a - b);
const mean = shares.reduce((a, b) => a + b, 0) / SEEDS;
console.log(
  `Mittel ${(mean * 100).toFixed(1)} %, Median ${(((sorted[9] + sorted[10]) / 2) * 100).toFixed(1)} %`,
  ends,
);
