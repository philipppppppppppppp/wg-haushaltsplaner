/* Karten ausspielen: was wohin darf und wie die Figuren erscheinen. */
import { CARDS, type CardId } from './karten.js';
import {
  BRIDGE_HALF,
  BRIDGES,
  clamp,
  distance,
  GAP_HIGH,
  GAP_LOW,
  HALF,
  HEIGHT,
  UNIT,
  WIDTH,
  type Point,
} from './feld.js';
import { COIN, DEPLOY_STEPS, radiusOf, type Figure, type Match, type Player, type Side } from './state.js';
import { keepOnTable } from './weg.js';

/** So tief vor jedem Brett darf keine Kanone stehen. */
const APPROACH = 2 * UNIT;

/** Eine Kanone auf der Zufahrt zu einem Brett hielte alle auf, die hinüber wollen. */
function blocksBridge(side: Side, card: CardId, { x, y }: Point): boolean {
  if (card !== 'kanone') return false;
  const near = side === 0 ? y > GAP_LOW - APPROACH : y < GAP_HIGH + APPROACH;
  return near && BRIDGES.some((bx) => Math.abs(x - bx) < BRIDGE_HALF + CARDS[card].radius);
}

/** Liegt der Punkt auf der eigenen Tischhälfte, frei von stehenden Uhren und keine Brückenzufahrt versperrend? */
export function fits(match: Match, side: Side, card: CardId, { x, y }: Point): boolean {
  const { radius } = CARDS[card];
  const low = side === 0 ? 0 : GAP_HIGH;
  const high = side === 0 ? GAP_LOW : HEIGHT;
  if (x < radius || x > WIDTH - radius || y < low + radius || y > high - radius) return false;
  if (blocksBridge(side, card, { x, y })) return false;
  return match.clocks.every(
    (c) => c.hp <= 0 || distance(c, { x, y }) >= radiusOf(c) + radius,
  );
}

/** Auf halbe Fächer gerundet, so wie es im Protokoll steht. */
export const snap = (value: number) => Math.round(value / HALF) * HALF;

export function spawn(match: Match, side: Side, card: CardId, at: Point): void {
  const { count, hp, radius, life } = CARDS[card];
  for (let i = 0; i < count; i++) {
    // Mehrere Figuren stehen im Quadrat um den Punkt.
    const dx = count === 1 ? 0 : (i % 2 === 0 ? -1 : 1) * radius;
    const dy = count === 1 ? 0 : (i < 2 ? -1 : 1) * radius;
    match.figures.push({
      id: match.nextId++,
      kind: card,
      side,
      x: clamp(at.x + dx, radius, WIDTH - radius),
      y: clamp(at.y + dy, radius, HEIGHT - radius),
      faceX: 0,
      faceY: side === 0 ? 1000 : -1000,
      hp,
      state: 'deploy',
      lastAttack: -1,
      target: 0,
      wait: 0,
      deploy: DEPLOY_STEPS,
      life,
      run: 0,
      turnAt: 0,
      turn: 0,
      anchorX: 0,
      anchorY: 0,
      anchorAt: 0,
      walkedAt: -1,
      shoveUntil: 0,
    });
    // Die Enten außen im Quadrat dürfen nicht in einer Uhr erscheinen.
    const figure = match.figures[match.figures.length - 1] as Figure;
    keepOnTable(match, figure, at);
  }
}

/** Bezahlt die Karte im Handplatz und stellt sie auf. false, wenn das nicht geht. */
export function play(match: Match, side: Side, slot: number, at: Point): boolean {
  const player = match.players[side] as Player;
  const card = slot === 0 || slot === 1 || slot === 2 ? player.deck[slot] : undefined;
  if (match.end || !card || player.coins < CARDS[card].cost * COIN) return false;
  if (!fits(match, side, card, at)) return false;
  player.coins -= CARDS[card].cost * COIN;
  // Die gespielte Karte wandert ans Ende, die nächste rückt an ihren Platz.
  player.deck[slot] = player.deck[3] as CardId;
  player.deck.splice(3, 1);
  player.deck.push(card);
  spawn(match, side, card, at);
  return true;
}
