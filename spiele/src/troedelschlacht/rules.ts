/*
 * Regeln: Karten setzen, ein Schritt (1/20 Sekunde) und die Punkte. Alles ganzzahlig und ohne
 * Zufall außer dem aus der Startzahl, damit Server und Browser dasselbe rechnen.
 */
import { rival } from './bot.js';
import { CARDS, CLOCKS } from './karten.js';
import { HALF, type Point } from './feld.js';
import { act, ring, snapTrap, type Hits } from './kampf.js';
import { fits, play, snap } from './setzen.js';
import {
  COIN,
  MAX_COINS,
  MAX_STEPS,
  RUSH_STEP,
  STEPS_PER_SECOND,
  type Clock,
  type Figure,
  type Match,
} from './state.js';
import { separate, walk } from './weg.js';

/** Darf die Karte im Handplatz jetzt an diese Stelle? */
export function canPlace(match: Match, slot: number, x: number, y: number): boolean {
  const player = match.players[0];
  const card = slot === 0 || slot === 1 || slot === 2 ? player.deck[slot] : undefined;
  if (match.end || !card || player.coins < CARDS[card].cost * COIN) return false;
  return fits(match, 0, card, { x: snap(x), y: snap(y) });
}

/** Der Spieler setzt eine Karte; die Stelle wird auf halbe Fächer gerundet. */
export function place(match: Match, slot: number, x: number, y: number): boolean {
  const at: Point = { x: snap(x), y: snap(y) };
  if (!play(match, 0, slot, at)) return false;
  match.inputs.push({ step: match.step, slot, x: at.x / HALF, y: at.y / HALF });
  return true;
}

function earn(match: Match): void {
  const gain = match.step >= RUSH_STEP ? 2 : 1;
  for (const player of match.players) {
    player.coins = Math.min(MAX_COINS * COIN, player.coins + gain);
  }
}

/** Was die Figur in diesem Schritt tut; zurück kommt das Ziel, falls sie noch laufen muss. */
function update(match: Match, figure: Figure, hits: Hits): Figure | Clock | undefined {
  if (figure.wait > 0) figure.wait--;
  if (figure.deploy > 0) {
    figure.deploy--;
  } else if (figure.life > 0 && --figure.life === 0) {
    figure.hp = 0;
    match.events.push({ type: 'fall', id: figure.id, side: figure.side, x: figure.x, y: figure.y });
  } else if (figure.kind === 'falle') {
    figure.state = 'wait';
    snapTrap(match, figure, hits);
  } else {
    return act(match, figure, hits);
  }
  return undefined;
}

function hurt(match: Match, thing: Figure | Clock, damage: number): void {
  if (thing.hp <= 0) return;
  thing.hp = Math.max(0, thing.hp - damage);
  if (thing.hp === 0) {
    match.events.push({ type: 'fall', id: thing.id, side: thing.side, x: thing.x, y: thing.y });
  }
}

function finish(match: Match): void {
  const [own, other] = [match.clocks[2] as Clock, match.clocks[5] as Clock];
  if (own.hp <= 0) match.end = 'niederlage';
  else if (other.hp <= 0) match.end = 'sieg';
  else if (match.step >= MAX_STEPS) match.end = 'zeit';
}

/** Rechnet einen Schritt. Nach dem Ende passiert nichts mehr. */
export function step(match: Match): void {
  if (match.end) return;
  match.events = [];
  rival(match);
  const hits: Hits = new Map();
  // Feste Reihenfolge: Figuren nach Id, danach die Uhren.
  const walkers = match.figures.map((figure) => [figure, update(match, figure, hits)] as const);
  for (const [figure, target] of walkers) if (target) walk(match, figure, target);
  for (const clock of match.clocks) ring(match, clock, hits);
  for (const thing of [...match.figures, ...match.clocks]) {
    const damage = hits.get(thing.id);
    if (damage) hurt(match, thing, damage);
  }
  match.figures = match.figures.filter((f) => f.hp > 0);
  separate(match);
  match.step++;
  earn(match);
  finish(match);
}

function clockPoints(match: Match, clock: Clock): number {
  const max = CLOCKS[clock.kind].hp;
  if (clock.hp > 0) return Math.floor((500 * (max - clock.hp)) / max);
  if (clock.kind === 'wecker') return 1000;
  return 3000 + 10 * Math.floor((MAX_STEPS - match.step) / STEPS_PER_SECOND);
}

export function points(match: Match): number {
  const own = match.clocks.filter((c) => c.side === 0);
  const theirs = match.clocks.filter((c) => c.side === 1);
  const attack = theirs.reduce((sum, c) => sum + clockPoints(match, c), 0);
  // Eigene Uhren zählen erst nach voller Zeit oder Sieg, und nur mit stehender Tischuhr.
  const held = match.end === 'zeit' || match.end === 'sieg';
  return attack + (held ? 200 * own.filter((c) => c.hp > 0).length : 0);
}

