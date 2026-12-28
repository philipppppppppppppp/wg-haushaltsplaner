/*
 * Die sechs Karten und die Uhren. Längen in Einheiten (1 Fach = 1000), Zeiten in Schritten
 * (20 je Sekunde), Tempo in Einheiten je Schritt. „range“ ist der Abstand zwischen den Rändern.
 */
export const CARD_IDS = ['elefant', 'pferd', 'enten', 'kanone', 'katze', 'falle'] as const;

export type CardId = (typeof CARD_IDS)[number];

export interface Card {
  name: string;
  /** Ein Satz für die Oberfläche. */
  text: string;
  cost: number;
  count: number;
  hp: number;
  damage: number;
  /** Schritte zwischen zwei Schlägen. */
  cooldown: number;
  range: number;
  speed: number;
  radius: number;
  /** Gewicht beim Schieben. */
  mass: number;
  /** Schritte, die die Figur nach dem Aufstellen bleibt; 0 heißt unbegrenzt. */
  life: number;
}

export const CARDS: Readonly<Record<CardId, Readonly<Card>>> = {
  elefant: {
    name: 'Holzelefant',
    text: 'Sehr zäh und langsam, geht nur auf Uhren los.',
    cost: 5,
    count: 1,
    hp: 2100,
    damage: 170,
    cooldown: 30,
    range: 300,
    speed: 40,
    radius: 750,
    mass: 12,
    life: 0,
  },
  pferd: {
    name: 'Pferd',
    text: 'Schnell, nach einem Anlauf trifft der erste Schlag doppelt.',
    cost: 4,
    count: 1,
    hp: 800,
    damage: 110,
    cooldown: 24,
    range: 300,
    speed: 100,
    radius: 700,
    mass: 6,
    life: 0,
  },
  enten: {
    name: 'Quietscheenten',
    text: 'Vier kleine Enten, schwach und flink.',
    cost: 3,
    count: 4,
    hp: 180,
    damage: 45,
    cooldown: 20,
    range: 200,
    speed: 90,
    radius: 350,
    mass: 1,
    life: 0,
  },
  kanone: {
    name: 'Kanone',
    text: 'Bleibt stehen, schießt weit und hält 25 Sekunden.',
    cost: 4,
    count: 1,
    hp: 700,
    damage: 110,
    cooldown: 18,
    range: 5500,
    speed: 0,
    radius: 700,
    mass: 1000,
    life: 500,
  },
  katze: {
    name: 'Steinkatze',
    text: 'Solide im Nahkampf.',
    cost: 3,
    count: 1,
    hp: 1100,
    damage: 100,
    cooldown: 22,
    range: 300,
    speed: 60,
    radius: 650,
    mass: 5,
    life: 0,
  },
  falle: {
    name: 'Mausefalle',
    text: 'Schnappt einmal zu, trifft alles in der Nähe und hält 25 Sekunden.',
    cost: 2,
    count: 1,
    hp: 1,
    damage: 400,
    cooldown: 0,
    range: 1800,
    speed: 0,
    radius: 600,
    mass: 0,
    life: 500,
  },
};

export type ClockKind = 'wecker' | 'tischuhr';

export const CLOCKS = {
  wecker: { name: 'Wecker', hp: 1400, damage: 60, cooldown: 18, range: 6000, radius: 1200 },
  tischuhr: { name: 'Tischuhr', hp: 2400, damage: 80, cooldown: 20, range: 6000, radius: 1800 },
} as const;
