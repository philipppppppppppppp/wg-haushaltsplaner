/*
 * Spielstrategien für die Trödelschlacht, benutzt vom Balance-Skript. Sie spielen nur über die
 * öffentliche Schnittstelle und sehen, was auch ein Mensch sieht.
 */
import {
  canPlace,
  CARD_IDS,
  CARDS,
  coinsOf,
  createMatch,
  handOf,
  place,
  points,
  step,
} from '../dist/troedelschlacht/index.js';

const LANES = [3500, 14500];

/** Legt die Karte an die Stelle oder ein Stück davor, falls dort eine Uhr steht. */
function put(match, card, x, y) {
  const slot = handOf(match, 0).indexOf(card);
  if (slot < 0) return false;
  const spot = [y, 14000, 11000].find((at) => canPlace(match, slot, x, at));
  return spot !== undefined && place(match, slot, x, spot);
}

const affordable = (match) =>
  handOf(match, 0).filter((c) => CARDS[c].cost <= coinsOf(match, 0));

export const idle = () => () => {};

/** Alle paar Sekunden die teuerste bezahlbare Karte, abwechselnd links und rechts. */
export const simple = () => {
  let lane = 0;
  return (match) => {
    if (match.step % 100 !== 20) return;
    const [card] = affordable(match).sort((a, b) => CARDS[b].cost - CARDS[a].cost);
    if (card && put(match, card, LANES[lane], 13000)) lane = 1 - lane;
  };
};

const COUNTERS = {
  elefant: ['enten', 'kanone', 'katze', 'pferd'],
  pferd: ['katze', 'enten', 'falle', 'kanone'],
  enten: ['falle', 'katze', 'pferd'],
  kanone: ['elefant', 'pferd', 'enten', 'katze'],
  katze: ['enten', 'pferd', 'kanone'],
};

function counter(match) {
  const foes = match.figures.filter((f) => f.side === 1 && f.kind !== 'falle' && f.y < 18000);
  for (const lane of [0, 1]) {
    const here = foes.filter((f) => (f.x < 9000 ? 0 : 1) === lane);
    const own = match.figures.filter(
      (f) => f.side === 0 && f.kind !== 'elefant' && (f.x < 9000 ? 0 : 1) === lane && f.y < 19000,
    );
    if (here.length === 0 || own.length >= here.length) continue;
    const foe = here.reduce((a, b) => (b.y < a.y ? b : a));
    const card = COUNTERS[foe.kind].find((c) => affordable(match).includes(c));
    if (!card) return true;
    const y = Math.min(14000, foe.y - (card === 'falle' ? 2000 : 2500));
    const x = card === 'kanone' ? (lane === 0 ? 6500 : 11500) : foe.x;
    put(match, card, x, card === 'kanone' ? 10500 : y);
    return true;
  }
  return false;
}

/** Die Begleitung hinter dem Anführer; true, sobald sie steht. */
function follow(match, lane) {
  const card = ['enten', 'katze', 'pferd'].find((c) => affordable(match).includes(c));
  return card !== undefined && put(match, card, LANES[lane], 11000);
}

/** Anführer auf die schwächere Bahn; liefert deren Nummer, sonst -1. */
function lead(match) {
  if (coinsOf(match, 0) < 8) return -1;
  const lane = match.clocks[3].hp <= match.clocks[4].hp ? 0 : 1;
  const first = ['elefant', 'pferd'].find((c) => handOf(match, 0).includes(c));
  if (first) return put(match, first, LANES[lane], first === 'elefant' ? 12000 : 13000) ? lane : -1;
  const card = ['enten', 'katze', 'kanone', 'falle'].find((c) => handOf(match, 0).includes(c));
  if (card && coinsOf(match, 0) >= 10) put(match, card, LANES[lane], 13000);
  return -1;
}

/** Verteidigt gezielt und greift sonst mit Anführer und Begleitung auf der schwächeren Bahn an. */
export const clever = () => {
  let escort = -1;
  return (match) => {
    if (match.step % 8 !== 0 || counter(match)) return;
    if (escort < 0) escort = lead(match);
    else if (follow(match, escort)) escort = -1;
  };
};

/** Nur eine Kartenart: Der Stapel besteht dafür ganz aus ihr. */
export const only = (card) => () => {
  let lane = 0;
  return (match) => {
    if (match.step === 0) match.players[0].deck = CARD_IDS.map(() => card);
    if (match.step % 10 !== 0) return;
    if (put(match, card, LANES[lane], card === 'kanone' ? 12000 : 13500)) lane = 1 - lane;
  };
};

export function run(seed, strategy) {
  const match = createMatch(seed);
  const act = strategy();
  while (!match.end) {
    act(match);
    step(match);
  }
  return { match, score: points(match) };
}
