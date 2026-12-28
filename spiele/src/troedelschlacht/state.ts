/* Der Zustand einer Partie. Nur Zahlen und Wörter, damit er sich leicht kopieren lässt. */
import { createRng } from '../lib/rng.js';
import { CARD_IDS, CARDS, CLOCKS, type CardId, type ClockKind } from './karten.js';
import { BRIDGES, HEIGHT, WIDTH, type Point } from './feld.js';

export const STEPS_PER_SECOND = 20;
export const MAX_STEPS = 120 * STEPS_PER_SECOND;
/** Ab hier gibt es doppelt so schnell Kleingeld. */
export const RUSH_STEP = 90 * STEPS_PER_SECOND;
/** So viele Teile hat ein Kleingeld; je Schritt kommt ein Teil dazu (2,4 s), am Ende zwei. */
export const COIN = 48;
export const MAX_COINS = 10;
export const START_COINS = 5;
export const DEPLOY_STEPS = STEPS_PER_SECOND;
export const HAND_SIZE = 3;

/** 0 ist der Spieler (unten), 1 der Rechner (oben). */
export type Side = 0 | 1;

export type FigureState = 'deploy' | 'wait' | 'walk' | 'attack';

export interface Figure extends Point {
  id: number;
  kind: CardId;
  side: Side;
  /** Blickrichtung als Vektor der Länge rund 1000. */
  faceX: number;
  faceY: number;
  hp: number;
  state: FigureState;
  /** Schritt des letzten Schlags, -1 vor dem ersten. */
  lastAttack: number;
  /** Id der Figur oder Uhr, auf die sie losgeht; 0 ohne Ziel. */
  target: number;
  /** Schritte bis zum nächsten Schlag. */
  wait: number;
  /** Schritte, die noch zum Aufstellen fehlen. */
  deploy: number;
  /** Restliche Lebensdauer in Schritten; 0 bei unbegrenzter. */
  life: number;
  /** Am Stück gelaufene Strecke (Anlauf des Pferdes). */
  run: number;
  /** Seite, auf der sie an Hindernissen vorbeigeht (1 oder -1, 0 noch keine), und seit wann zuletzt. */
  turnAt: number;
  turn: number;
  /** Ausgangspunkt der Fortschrittsprüfung, seit welchem Schritt, und zuletzt gelaufen. */
  anchorX: number;
  anchorY: number;
  anchorAt: number;
  walkedAt: number;
  /** Bis zu diesem Schritt schiebt sie sich durch Kanonen und eigene Figuren. */
  shoveUntil: number;
}

export interface Clock extends Point {
  id: number;
  kind: ClockKind;
  side: Side;
  hp: number;
  wait: number;
  target: number;
  lastAttack: number;
}

export interface Player {
  /** Kleingeld in Teilen, siehe COIN. */
  coins: number;
  /** Die ersten drei sind die Hand, die vierte ist die nächste Karte. */
  deck: CardId[];
}

export type GameEvent =
  | { type: 'hit'; from: number; to: number; damage: number }
  | { type: 'shot'; from: number; to: number; damage: number }
  | { type: 'snap'; id: number; x: number; y: number }
  | { type: 'fall'; id: number; side: Side; x: number; y: number };

export interface Input {
  step: number;
  slot: number;
  /** In halben Fächern. */
  x: number;
  y: number;
}

export interface Plan extends Point {
  card: CardId;
  at: number;
}

export interface Bot {
  plan: Plan | null;
  /** Vorher entscheidet er nichts Neues. */
  readyAt: number;
  /** Kleingeld, ab dem er angreift. */
  attackAt: number;
  /** Bahn des laufenden Angriffs, dem noch die Begleitung fehlt, sonst -1. */
  escort: number;
  escortUntil: number;
}

export type EndReason = 'sieg' | 'niederlage' | 'zeit';

export interface Match {
  seed: number;
  /** Zahl der gespielten Schritte. */
  step: number;
  figures: Figure[];
  clocks: Clock[];
  players: [Player, Player];
  events: GameEvent[];
  inputs: Input[];
  bot: Bot;
  nextId: number;
  end: EndReason | null;
}

/** Eine Zufallszahl, die nur von Startzahl, Schritt und Zweck abhängt. */
export const chance = (seed: number, step: number, salt: number, limit: number) =>
  createRng((seed ^ Math.imul(step + 1, 2654435761) ^ Math.imul(salt, 40503)) | 0).below(limit);

function shuffledDeck(seed: number, side: Side): CardId[] {
  const rng = createRng((seed ^ Math.imul(side + 1, 1540483477)) | 0);
  const deck = [...CARD_IDS];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = rng.below(i + 1);
    [deck[i], deck[j]] = [deck[j] as CardId, deck[i] as CardId];
  }
  return deck;
}

function clock(id: number, kind: ClockKind, side: Side, x: number, y: number): Clock {
  const hp = CLOCKS[kind].hp;
  const at = side === 0 ? y : HEIGHT - y;
  return { id, kind, side, x, y: at, hp, wait: 0, target: 0, lastAttack: -1 };
}

/** Die Uhren haben die Ids 1 bis 6: je Seite linker Wecker, rechter Wecker, Tischuhr. */
function clocksOf(side: Side): Clock[] {
  const first = side * 3 + 1;
  return [
    clock(first, 'wecker', side, BRIDGES[0], 6500),
    clock(first + 1, 'wecker', side, BRIDGES[1], 6500),
    clock(first + 2, 'tischuhr', side, WIDTH / 2, 2500),
  ];
}

export function createMatch(seed: number): Match {
  const player = (side: Side): Player => ({
    coins: START_COINS * COIN,
    deck: shuffledDeck(seed, side),
  });
  return {
    seed,
    step: 0,
    figures: [],
    clocks: [...clocksOf(0), ...clocksOf(1)],
    players: [player(0), player(1)],
    events: [],
    inputs: [],
    bot: { plan: null, readyAt: 0, attackAt: 8 + chance(seed, 0, 1, 3), escort: -1, escortUntil: 0 },
    nextId: 7,
    end: null,
  };
}

export function cloneMatch(match: Match): Match {
  const player = (p: Player): Player => ({ coins: p.coins, deck: [...p.deck] });
  const { plan } = match.bot;
  return {
    ...match,
    figures: match.figures.map((f) => ({ ...f })),
    clocks: match.clocks.map((c) => ({ ...c })),
    players: [player(match.players[0]), player(match.players[1])],
    events: match.events.map((e) => ({ ...e })),
    inputs: match.inputs.map((i) => ({ ...i })),
    bot: { ...match.bot, plan: plan ? { ...plan } : null },
  };
}

export const radiusOf = (thing: Figure | Clock) =>
  thing.kind === 'wecker' || thing.kind === 'tischuhr'
    ? CLOCKS[thing.kind].radius
    : CARDS[thing.kind].radius;

/** Ganzes Kleingeld einer Seite. */
export const coinsOf = (match: Match, side: Side) =>
  Math.floor((match.players[side] as Player).coins / COIN);

export const handOf = (match: Match, side: Side) =>
  (match.players[side] as Player).deck.slice(0, HAND_SIZE);

export const nextCardOf = (match: Match, side: Side) =>
  (match.players[side] as Player).deck[HAND_SIZE] as CardId;
