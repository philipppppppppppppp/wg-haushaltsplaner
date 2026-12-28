/* Ziele wählen und zuschlagen. Schaden zählt erst am Ende des Schritts, für alle zugleich. */
import { CARDS, CLOCKS } from './karten.js';
import { distance, laneOf } from './feld.js';
import { radiusOf, type Clock, type Figure, type Match } from './state.js';
import { face } from './weg.js';

export type Hits = Map<number, number>;

const SIGHT = 5000;
/** Ab diesem Anlauf trifft das Pferd doppelt. */
const CHARGE = 3000;
/** Wartezeit bis zum ersten Schlag, sobald das Ziel erreicht ist. */
const WINDUP = 8;

const gap = (a: Figure | Clock, b: Figure | Clock) => distance(a, b) - radiusOf(a) - radiusOf(b);

const isEnemy = (side: number) => (f: Figure) => f.side !== side && f.kind !== 'falle' && f.hp > 0;

function nearest(from: Figure | Clock, figures: Figure[], within: number): Figure | undefined {
  let best: Figure | undefined;
  let bestGap = within + 1;
  for (const figure of figures) {
    if (!isEnemy(from.side)(figure)) continue;
    const d = gap(from, figure);
    if (d < bestGap) [best, bestGap] = [figure, d];
  }
  return best;
}

/** Der Wecker der eigenen Bahn, ist er gefallen die Tischuhr. */
export function clockGoal(match: Match, figure: Figure): Clock {
  const first = figure.side === 0 ? 3 : 0;
  const alarm = match.clocks[first + laneOf(figure.x)] as Clock;
  return alarm.hp > 0 ? alarm : (match.clocks[first + 2] as Clock);
}

function targetOf(match: Match, figure: Figure): Figure | Clock {
  const { range, speed } = CARDS[figure.kind];
  if (figure.kind === 'elefant') return clockGoal(match, figure);
  // Wer schon zuschlägt, bleibt bei seinem Ziel.
  const current =
    match.figures.find((f) => f.id === figure.target) ??
    match.clocks.find((c) => c.id === figure.target);
  if (current && current.hp > 0 && figure.state === 'attack' && gap(figure, current) <= range) {
    return current;
  }
  const clock = clockGoal(match, figure);
  const seen = nearest(figure, match.figures, speed === 0 ? range : SIGHT);
  return seen && gap(figure, seen) < gap(figure, clock) ? seen : clock;
}

function strike(match: Match, figure: Figure, target: Figure | Clock, hits: Hits): void {
  const card = CARDS[figure.kind];
  const charged = figure.kind === 'pferd' && figure.run >= CHARGE;
  const damage = card.damage * (charged ? 2 : 1);
  hits.set(target.id, (hits.get(target.id) ?? 0) + damage);
  match.events.push({
    type: figure.kind === 'kanone' ? 'shot' : 'hit',
    from: figure.id,
    to: target.id,
    damage,
  });
  figure.wait = card.cooldown;
  figure.run = 0;
  figure.lastAttack = match.step;
}

/**
 * Zielen und zuschlagen. Wer noch laufen muss, bekommt sein Ziel zurück: Gelaufen wird erst, wenn
 * alle gezielt haben, sonst wäre die später gerechnete Seite beim Erstschlag im Vorteil.
 */
export function act(match: Match, figure: Figure, hits: Hits): Figure | Clock | undefined {
  const { range, speed } = CARDS[figure.kind];
  const target = targetOf(match, figure);
  figure.target = target.id;
  if (gap(figure, target) <= range) {
    if (figure.state !== 'attack') figure.wait = Math.max(figure.wait, WINDUP);
    figure.state = 'attack';
    face(figure, target);
    if (figure.wait === 0) strike(match, figure, target, hits);
  } else if (speed === 0) {
    figure.state = 'wait';
    figure.target = 0;
  } else {
    figure.state = 'walk';
    return target;
  }
  return undefined;
}

/** Die Falle schnappt, sobald ein Gegner sie berührt, und trifft alles im Umkreis. */
export function snapTrap(match: Match, trap: Figure, hits: Hits): void {
  const enemies = match.figures.filter(isEnemy(trap.side));
  if (!enemies.some((f) => gap(trap, f) <= 300)) return;
  const { range, damage } = CARDS.falle;
  for (const enemy of enemies) {
    if (distance(trap, enemy) <= range) hits.set(enemy.id, (hits.get(enemy.id) ?? 0) + damage);
  }
  match.events.push({ type: 'snap', id: trap.id, x: trap.x, y: trap.y });
  trap.hp = 0;
}

/** Die Tischuhr schlägt erst, wenn sie getroffen wurde oder ein Wecker ihrer Seite fiel. */
export function awake(match: Match, clock: Clock): boolean {
  if (clock.kind === 'wecker') return true;
  return (
    clock.hp < CLOCKS.tischuhr.hp ||
    match.clocks.some((c) => c.side === clock.side && c.kind === 'wecker' && c.hp <= 0)
  );
}

/** Bleibt beim Ziel, solange es in Reichweite ist. */
function aim(match: Match, clock: Clock): Figure | undefined {
  const { range } = CLOCKS[clock.kind];
  const held = match.figures.find((f) => f.id === clock.target && f.hp > 0);
  return held && gap(clock, held) <= range ? held : nearest(clock, match.figures, range);
}

export function ring(match: Match, clock: Clock, hits: Hits): void {
  if (clock.wait > 0) clock.wait--;
  if (clock.hp <= 0 || !awake(match, clock)) return;
  const target = aim(match, clock);
  clock.target = target?.id ?? 0;
  if (!target || clock.wait > 0) return;
  const { damage, cooldown } = CLOCKS[clock.kind];
  hits.set(target.id, (hits.get(target.id) ?? 0) + damage);
  match.events.push({ type: 'shot', from: clock.id, to: target.id, damage });
  clock.wait = cooldown;
  clock.lastAttack = match.step;
}
