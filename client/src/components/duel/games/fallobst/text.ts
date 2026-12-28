/* Was Leiste und Vorlesehilfe sagen. */
import { FRUITS, gnomesLeft, LEVELS, shotsLeft, type Game } from 'spiele/fallobst';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const restText = (game: Game) => `Noch ${shotsLeft(game)} Schuss`;

const ARTICLE = { apfel: 'ein', zitrone: 'eine', limette: 'eine' };

function next(game: Game) {
  const fruit = game.fruits[game.shots.length]!;
  return `Im Gummi liegt ${ARTICLE[fruit]} ${FRUITS[fruit].name}.`;
}

export function intro(game: Game): string {
  const level = LEVELS[game.level]!.name;
  const gnomes = count(gnomesLeft(game), 'Gartenzwerg steht', 'Gartenzwerge stehen');
  const start = `Aufbau „${level}“: ${gnomes} auf dem Gartentisch.`;
  return shotsLeft(game) && gnomesLeft(game) ? `${start} ${next(game)}` : start;
}

export function result(game: Game, hit: number, gained: number): string {
  const gnomes = hit
    ? `${count(hit, 'Zwerg', 'Zwerge')} umgeworfen.`
    : 'Kein Zwerg umgeworfen.';
  const parts = [`Schuss ${game.shots.length}: ${gnomes} ${count(gained, 'Punkt', 'Punkte')} dazu.`];
  const left = gnomesLeft(game);
  parts.push(left ? `Noch ${count(left, 'Zwerg', 'Zwerge')}.` : 'Alle Zwerge liegen.');
  if (left && shotsLeft(game)) parts.push(next(game));
  return parts.join(' ');
}

export const endText = (game: Game) =>
  gnomesLeft(game) === 0 ? 'Alle Zwerge liegen.' : 'Kein Schuss mehr.';
