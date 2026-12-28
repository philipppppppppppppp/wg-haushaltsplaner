/*
 * Von Hand entworfene Aufbauten. Je Gegenstand ein Buchstabe und die Bildmitte in cm; die Höhe ergibt
 * sich: Jedes Teil steht auf dem, was vorher an derselben Stelle steht.
 *   Z Zwerg, K Kiste, C Karton, D Dose (13 cm), E Dose (14 cm), B Brett, P Pfosten
 * Die Schleuder steht bei x = 22, sichtbar ist am Handy 0 bis 170.
 */
import { centreOf, ITEMS, type Item } from './dinge.js';

export interface Placed {
  item: Item;
  /** Schwerpunkt, y über dem Tisch. */
  x: number;
  y: number;
}

export const LEVELS: readonly { name: string; build: string }[] = [
  { name: 'Brücke auf zwei Kisten', build: 'K75 K120 K148 D114 D134 D154 B134 Z118 Z150 Z99' },
  { name: 'Dosenturm neben dem Karton', build: 'C96 Z96 D141 D153 B147 D137 D157 B147 Z147 Z63' },
  { name: 'Zwei Türme', build: 'K52 K52 K52 K83 K83 Z83 C140 C143 Z140 Z115' },
  { name: 'Treppe', build: 'D86 Z86 K107 Z107 K137 K137 Z137' },
  { name: 'Haus aus Pfosten', build: 'P64 C77 C77 C77 K48 K46 P94 P130 B112 Z112 Z138 K158 Z158' },
  { name: 'Dosenwand', build: 'K148 K148 D65 D76 D87 D70 D81 D75 Z75 K156 Z150 Z164' },
  { name: 'Unterm Dach', build: 'K122 K158 E122 E158 B140 Z140 Z126 Z69' },
  { name: 'Drei Sockel', build: 'C82 D65 Z65 K110 D110 Z110 C160 D160 Z160' },
  { name: 'Kartonecke', build: 'K87 C87 Z105 K126 C126 Z126 Z143' },
  { name: 'Kartonberg', build: 'C90 C112 C134 C101 C123 C112 Z112 Z66 Z161' },
  { name: 'Wachposten', build: 'D96 D96 P48 Z75 K132 C132 Z132 P161 Z152' },
  { name: 'Sechs Türme', build: 'E61 E61 Z61 D85 D85 C101 Z101 C125 K125 C153 C153 Z153' },
  { name: 'Zaun', build: 'P63 Z82 P151 Z135 P145 Z164' },
  { name: 'Pyramide', build: 'K92 K120 K148 K106 K134 K120 Z120 Z66 Z167' },
  { name: 'Zwei Etagen', build: 'E129 E165 B147 E129 E165 B147 Z135 Z159 Z63' },
  { name: 'Kistenburg', build: 'C47 C47 K86 C86 C150 D80 D165 Z89 Z144 Z102' },
  { name: 'Stufenweg', build: 'C65 C65 C89 Z89 C115 K115 P137 Z137 K156 K156 Z156' },
  { name: 'Hindernislauf', build: 'C54 P86 Z77 C100 C100 D120 Z120 C142 K142 D163 D163 Z163' },
  { name: 'Versteck', build: 'P144 C50 C50 K75 C75 Z112 C130 Z130 Z162' },
  { name: 'Vorposten', build: 'Z69 K93 K93 C117 Z117 E137 E137 Z137' },
  { name: 'Hinter der Mauer', build: 'C72 K72 Z93 C113 D113 Z113 P130 Z130 K149 Z149' },
  { name: 'Pfostenreihe', build: 'K68 K68 K95 Z95 P112 D124 Z124 C150 K144 P164 Z164' },
  { name: 'Torbogen', build: 'K156 K156 K65 K65 K111 K111 B88 Z76 Z100 Z164' },
  { name: 'Lagerregal', build: 'C96 C136 B116 C96 C136 B116 Z100 Z132 Z66' },
  { name: 'Aussichtsturm', build: 'K124 K124 K124 Z124 D82 Z82 C160 Z160 Z102' },
  { name: 'Schießbude', build: 'C70 K70 Z90 D109 D109 C125 C125 Z125 E141 E141 Z141' },
];

const CODES: Record<string, Item> = {
  Z: 'zwerg',
  K: 'kiste',
  C: 'karton',
  D: 'dose',
  E: 'dose2',
  B: 'brett',
  P: 'pfosten',
};

/** Wie weit zwei Teile übereinanderragen müssen, damit eines auf dem anderen steht. */
const OVERLAP = 0.5;

const parts = (build: string) =>
  build.split(' ').map((word) => ({ item: CODES[word[0]!]!, x: Number(word.slice(1)) }));

/** Unter- und Oberkante samt ihrer Spanne: Darauf steht ein Teil, und darauf stehen andere. */
function faces(item: Item) {
  const { outline } = ITEMS[item];
  const ys = outline.map((v) => v.y);
  const bottom = Math.min(...ys);
  const top = Math.max(...ys);
  const span = (y: number) => {
    const xs = outline.filter((v) => v.y === y).map((v) => v.x);
    return { left: Math.min(...xs), right: Math.max(...xs) };
  };
  return { bottom, top, foot: span(bottom), head: span(top) };
}

/** Stellt die Teile der Reihe nach auf. */
export function place(build: string): Placed[] {
  const stood: { item: Item; x: number; top: number }[] = [];
  return parts(build).map(({ item, x }) => {
    const own = faces(item);
    let floor = 0;
    for (const below of stood) {
      const { head } = faces(below.item);
      const over =
        Math.min(x + own.foot.right, below.x + head.right) -
        Math.max(x + own.foot.left, below.x + head.left);
      if (over > OVERLAP) floor = Math.max(floor, below.top);
    }
    const base = floor - own.bottom;
    stood.push({ item, x, top: base + own.top });
    const centre = centreOf(item);
    return { item, x: x + centre.x, y: base + centre.y };
  });
}
