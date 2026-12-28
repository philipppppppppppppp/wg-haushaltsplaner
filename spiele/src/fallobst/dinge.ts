/*
 * Alles, was auf dem Tisch steht oder geschossen wird. Die Maße gehören zu den Fotos
 * (client/…/fallobst/bilder/masse.json), die Dichte ist so gewählt, dass Obst etwas bewirkt.
 */
import { createBody, measure, rectangle, type Body, type Vec } from './koerper.js';

export type Item = 'zwerg' | 'kiste' | 'karton' | 'dose' | 'dose2' | 'brett' | 'pfosten';
export type Fruit = 'apfel' | 'limette' | 'zitrone';
export type Kind = Item | Fruit;

interface Stuff {
  /** Umriss gegen den Uhrzeigersinn, von der Bildmitte aus. */
  outline: readonly Vec[];
  density: number;
  friction: number;
}

/** Nach dem Foto: Stiefel, Jacke, Schultern, Mützenspitze. Die Laterne ragt links heraus. */
const GNOME: Vec[] = [
  { x: -1.9, y: -12 },
  { x: 3.9, y: -12 },
  { x: 5.6, y: -5 },
  { x: 5.4, y: -1 },
  { x: 2.1, y: 12 },
  { x: -2, y: 3 },
  { x: -2.7, y: -7 },
];

/** Nach den Fotos, mit abgeschrägten Ecken: Sonst schwebt, was darauf oder daneben lehnt. */
const CARTON: Vec[] = [
  { x: -9.2, y: -8.4 },
  { x: 9.2, y: -8.4 },
  { x: 10, y: -7.6 },
  { x: 10, y: 7.1 },
  { x: 6, y: 8.4 },
  { x: -8.8, y: 8.4 },
  { x: -9.5, y: 4.6 },
  { x: -10, y: -7.2 },
];
const CAN: Vec[] = [
  { x: -5, y: -7 },
  { x: 5, y: -7 },
  { x: 5, y: 5.6 },
  { x: 4, y: 7 },
  { x: -4, y: 7 },
  { x: -5, y: 5.6 },
];

export const ITEMS: Record<Item, Stuff> = {
  zwerg: { outline: GNOME, density: 0.55, friction: 0.6 },
  kiste: { outline: rectangle(26, 14), density: 0.4, friction: 0.65 },
  karton: { outline: CARTON, density: 0.22, friction: 0.65 },
  dose: { outline: rectangle(10, 13), density: 0.55, friction: 0.5 },
  dose2: { outline: CAN, density: 0.55, friction: 0.5 },
  brett: { outline: rectangle(46, 3), density: 0.6, friction: 0.65 },
  pfosten: { outline: rectangle(5, 22), density: 0.6, friction: 0.65 },
};

/** Wo der Schwerpunkt im Bild liegt, von der Bildmitte aus. */
export function centreOf(item: Item): Vec {
  const { x, y } = measure(ITEMS[item].outline);
  return { x, y };
}

/** Der Umriss vom Schwerpunkt aus: So rechnet die Physik. */
export function cornersOf(item: Item): Vec[] {
  const centre = centreOf(item);
  return ITEMS[item].outline.map((v) => ({ x: v.x - centre.x, y: v.y - centre.y }));
}

interface Ammo {
  radius: number;
  density: number;
  /** Wie viel schneller als ein Apfel bei gleichem Zug. */
  speed: number;
  name: string;
}

export const FRUITS: Record<Fruit, Ammo> = {
  apfel: { radius: 4.2, density: 4.6, speed: 1, name: 'Apfel' },
  // Radius nach der kleineren Halbachse des Fotos, Masse wie bei 3,65 cm.
  zitrone: { radius: 3.45, density: 4.7, speed: 1.07, name: 'Zitrone' },
  limette: { radius: 3.2, density: 3.5, speed: 1.16, name: 'Limette' },
};

/** x und y: der Schwerpunkt. */
export function createItem(item: Item, x: number, y: number): Body {
  const { density, friction } = ITEMS[item];
  const body = createBody({ x, y, corners: cornersOf(item), density, friction, restitution: 0.1 });
  // Aufbauten stehen fertig da und rühren sich erst, wenn etwas sie trifft.
  body.asleep = true;
  return body;
}

export function createFruit(fruit: Fruit, x: number, y: number): Body {
  const { radius, density } = FRUITS[fruit];
  return createBody({ x, y, radius, density, friction: 0.6, restitution: 0.3 });
}
