/*
 * Misst, wie oft Spielstrategien gegen den Rechengegner gewinnen. Gewonnen hat, wer die
 * gegnerische Tischuhr fällt oder nach voller Zeit den Uhren mehr genommen als verloren hat.
 * Aufruf (im Ordner spiele, nach npm run build): node scripts/troedel-balance.mjs [Anzahl]
 *
 * Festgehaltenes Ergebnis (Startzahlen 1 bis 200, rund 30 s Laufzeit):
 *   nichts tun   Siege   0 %  Punkte     0  Dauer  65 s
 *   einfach      Siege  31 %  Punkte  1073  Dauer 116 s
 *   gezielt      Siege  76 %  Punkte  1401  Dauer 120 s
 *   nur elefant  Siege  42 %  Punkte  2062  Dauer 119 s
 *   nur pferd    Siege  49 %  Punkte  1522  Dauer 120 s
 *   nur enten    Siege  68 %  Punkte  1170  Dauer 120 s
 *   nur kanone   Siege   0 %  Punkte   600  Dauer 120 s
 *   nur katze    Siege  73 %  Punkte  1089  Dauer 120 s
 *   nur falle    Siege   0 %  Punkte   112  Dauer 110 s
 * „nur …“ spielt mit einem Stapel aus lauter gleichen Karten, was im Spiel nicht geht.
 */
import { CARD_IDS, CLOCKS } from '../dist/troedelschlacht/index.js';
import { clever, idle, only, run, simple } from './troedel-strategien.mjs';

const SEEDS = Number(process.argv[2] ?? 200);

/** Was eine Seite an Uhren verloren hat; eine gefallene Uhr zählt doppelt. */
const lost = (match, side) =>
  match.clocks
    .filter((c) => c.side === side)
    .reduce((sum, c) => sum + (CLOCKS[c.kind].hp - c.hp) + (c.hp === 0 ? CLOCKS[c.kind].hp : 0), 0);

export const won = (match) =>
  match.end === 'sieg' || (match.end === 'zeit' && lost(match, 1) > lost(match, 0));

const strategies = [
  ['nichts tun', idle],
  ['einfach', simple],
  ['gezielt', clever],
  ...CARD_IDS.map((card) => [`nur ${card}`, only(card)]),
];

for (const [name, strategy] of strategies) {
  let wins = 0;
  let total = 0;
  let steps = 0;
  const ends = { sieg: 0, niederlage: 0, zeit: 0 };
  for (let seed = 1; seed <= SEEDS; seed++) {
    const { match, score } = run(seed, strategy);
    if (won(match)) wins++;
    ends[match.end]++;
    total += score;
    steps += match.step;
  }
  console.log(
    `${name.padEnd(12)} Siege ${((100 * wins) / SEEDS).toFixed(0).padStart(3)} %` +
      `  Punkte ${String(Math.round(total / SEEDS)).padStart(5)}` +
      `  Dauer ${(steps / SEEDS / 20).toFixed(0).padStart(3)} s  ${JSON.stringify(ends)}`,
  );
}
