/*
 * Der Rechengegner (Seite 1, oben). Gleiche Karten, gleiches Kleingeld, gleiche Regeln; er sieht
 * nur das Feld. Er entscheidet und setzt erst 0,6 Sekunden später.
 */
import { CARDS, type CardId } from './karten.js';
import { BRIDGES, clamp, GAP_HIGH, HEIGHT, laneOf, WIDTH, type Point } from './feld.js';
import { fits, play } from './setzen.js';
import { chance, coinsOf, handOf, type Clock, type Figure, type Match, type Plan } from './state.js';

/** Stellschrauben, gemessen mit scripts/troedel-balance.mjs. */
export const BOT = {
  /** Reaktionszeit in Schritten. */
  delay: 12,
  /** Ab dieser Höhe gilt eine gegnerische Figur als Bedrohung. */
  watch: GAP_HIGH + 1000,
  /** Kleingeld, ab dem er angreift: attackMin plus 0 bis 2. */
  attackMin: 8,
  /** So viel mehr an Wert darf anrücken, ohne dass er reagiert (100 = 1 Kleingeld). */
  slack: 0,
  /** Atempause nach jeder gespielten Karte, in Schritten. */
  pause: 90,
};

/** Die passenden Antworten je Angreifer, beste zuerst. */
const COUNTERS: Readonly<Record<CardId, readonly CardId[]>> = {
  elefant: ['enten', 'kanone', 'katze', 'pferd'],
  pferd: ['katze', 'enten', 'falle', 'kanone'],
  enten: ['falle', 'katze', 'pferd'],
  kanone: ['elefant', 'pferd', 'enten', 'katze'],
  katze: ['enten', 'pferd', 'kanone', 'katze'],
  falle: [],
};

const worth = (figures: readonly Figure[]) =>
  figures.reduce((sum, f) => sum + Math.trunc((CARDS[f.kind].cost * 100) / CARDS[f.kind].count), 0);

function threats(match: Match, lane: number): Figure[] {
  return match.figures.filter(
    (f) => f.side === 0 && f.kind !== 'falle' && f.y > BOT.watch && laneOf(f.x) === lane,
  );
}

const defenders = (match: Match, lane: number) =>
  match.figures.filter(
    (f) => f.side === 1 && f.kind !== 'elefant' && laneOf(f.x) === lane && f.y < GAP_HIGH + 9000,
  );

/** Wo eine Abwehrkarte am besten steht. */
function guardPost(card: CardId, foe: Figure): Point {
  const lane = laneOf(foe.x);
  if (card === 'kanone') return { x: lane === 0 ? 6500 : 11500, y: 21500 };
  const ahead = card === 'falle' ? 2000 : 2500;
  const y = clamp(foe.y + ahead, GAP_HIGH + 1000, HEIGHT - 3000);
  return { x: clamp(foe.x, 2000, WIDTH - 2000), y };
}

function defend(match: Match): Omit<Plan, 'at'> | null {
  const danger = [0, 1].map(
    (lane) => worth(threats(match, lane)) - worth(defenders(match, lane)),
  ) as [number, number];
  const lane = danger[0] >= danger[1] ? 0 : 1;
  if (danger[lane] <= BOT.slack) return null;
  // Die vorderste Figur zuerst.
  const foe = threats(match, lane).reduce((a, b) => (b.y > a.y ? b : a));
  const coins = coinsOf(match, 1);
  const hand = handOf(match, 1);
  // Passt keine, nimmt er, was er sonst zum Verteidigen hat.
  const choices = [...COUNTERS[foe.kind], 'katze', 'pferd', 'enten', 'kanone'] as const;
  const card = choices.find((c) => hand.includes(c) && CARDS[c].cost <= coins);
  return card ? { card, ...guardPost(card, foe) } : null;
}

/** Die Bahn mit dem schwächeren Wecker des Spielers. */
function weakLane(match: Match): number {
  const [left, right] = [match.clocks[0] as Clock, match.clocks[1] as Clock];
  if (left.hp !== right.hp) return left.hp < right.hp ? 0 : 1;
  return chance(match.seed, match.step, 2, 2);
}

const lanePoint = (lane: number, y: number): Point => ({ x: BRIDGES[lane] as number, y });

function escort(match: Match): Omit<Plan, 'at'> | null {
  const { bot } = match;
  if (bot.escort < 0) return null;
  const hand = handOf(match, 1);
  const card = (['enten', 'katze', 'pferd'] as const).find((c) => hand.includes(c));
  if (!card || match.step > bot.escortUntil) {
    bot.escort = -1;
    return null;
  }
  if (CARDS[card].cost > coinsOf(match, 1)) return null;
  const plan = { card, ...lanePoint(bot.escort, 21000) };
  bot.escort = -1;
  return plan;
}

function attack(match: Match): Omit<Plan, 'at'> | null {
  const coins = coinsOf(match, 1);
  if (coins < Math.min(10, match.bot.attackAt)) return null;
  const hand = handOf(match, 1);
  const lead = (['elefant', 'pferd'] as const).find((c) => hand.includes(c));
  if (lead) {
    const lane = weakLane(match);
    match.bot.escort = lane;
    match.bot.escortUntil = match.step + 100;
    match.bot.attackAt = BOT.attackMin + chance(match.seed, match.step, 1, 3);
    return { card: lead, ...lanePoint(lane, lead === 'elefant' ? 20000 : 19000) };
  }
  // Ohne Anführer in der Hand: volles Kleingeld nicht verschenken.
  if (coins < 10) return null;
  const card = (['enten', 'katze', 'kanone', 'falle'] as const).find((c) => hand.includes(c));
  if (!card) return null;
  const lane = weakLane(match);
  const y = card === 'falle' ? 18000 : 21000;
  return { card, ...lanePoint(lane, y) };
}

function carryOut(match: Match, plan: Plan): void {
  const slot = handOf(match, 1).indexOf(plan.card);
  if (slot < 0) return;
  // Steht schon eine Uhr dort, rückt er Richtung Lücke.
  const at = fits(match, 1, plan.card, plan) ? plan : { x: plan.x, y: GAP_HIGH + 2000 };
  play(match, 1, slot, at);
}

export function rival(match: Match): void {
  const { bot } = match;
  if (bot.plan) {
    if (match.step < bot.plan.at) return;
    carryOut(match, bot.plan);
    bot.plan = null;
    bot.readyAt = match.step + BOT.pause;
    return;
  }
  if (match.step < bot.readyAt) return;
  const choice = defend(match) ?? escort(match) ?? attack(match);
  if (choice) bot.plan = { ...choice, at: match.step + BOT.delay };
}
