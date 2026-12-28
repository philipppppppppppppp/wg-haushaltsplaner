/*
 * Die zwölf Streckenteile der Holzbahn. Einheit cm, y nach oben, jedes Teil 100 cm lang.
 * Ein Teil besteht aus Linienzügen; zwischen zweien ist ein echtes Loch. Jeder Linienzug ist
 * durch Stützstellen [x, Höhe, Steigung] gegeben, dazwischen kubisch (gebogenes Sperrholz),
 * und wird in Punkte im Abstand von rund 2 cm zerlegt. Diese Punkte sind die Bahn: Die Physik
 * rechnet mit ihnen, und die Bilder werden genau nach ihnen gerendert.
 */

export type Point = readonly [x: number, y: number];
type Knot = readonly [x: number, y: number, slope: number];

export interface TrackPiece {
  id: string;
  name: string;
  /** 1 leicht bis 3 schwer. */
  schwere: 1 | 2 | 3;
  linien: readonly (readonly Point[])[];
}

export const PIECE_LENGTH = 100;
const SPACING = 2;
/** Feinheit, mit der die Kurve vor dem Teilen abgetastet wird. */
const FINE = 200;

/** Auf Tausendstel gerundet, damit JSON für die Bilder und Physik dieselben Zahlen haben. */
const milli = (value: number) => Math.floor(value * 1000 + 0.5) / 1000;

function hermite([x0, y0, m0]: Knot, [x1, y1, m1]: Knot, t: number): Point {
  const w = x1 - x0;
  const t2 = t * t;
  const t3 = t2 * t;
  const y =
    (2 * t3 - 3 * t2 + 1) * y0 +
    (t3 - 2 * t2 + t) * w * m0 +
    (3 * t2 - 2 * t3) * y1 +
    (t3 - t2) * w * m1;
  return [x0 + w * t, y];
}

const distance = (a: Point, b: Point) =>
  Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]));

/** Glatte Linie durch die Stützstellen, in gleich lange Stücke von rund 2 cm geteilt. */
function line(...knots: Knot[]): Point[] {
  const fine: Point[] = [[knots[0]![0], knots[0]![1]]];
  const along = [0];
  for (let k = 1; k < knots.length; k += 1) {
    for (let i = 1; i <= FINE; i += 1) {
      const point = hermite(knots[k - 1]!, knots[k]!, i / FINE);
      along.push(along[along.length - 1]! + distance(fine[fine.length - 1]!, point));
      fine.push(point);
    }
  }
  const total = along[along.length - 1]!;
  const count = Math.floor(total / SPACING) + 1;
  const points: Point[] = [];
  let j = 1;
  for (let i = 0; i <= count; i += 1) {
    const at = (total * i) / count;
    while (j < fine.length - 1 && along[j]! < at) j += 1;
    const t = Math.min(1, (at - along[j - 1]!) / (along[j]! - along[j - 1]!));
    const [ax, ay] = fine[j - 1]!;
    const [bx, by] = fine[j]!;
    points.push([milli(ax + (bx - ax) * t), milli(ay + (by - ay) * t)]);
  }
  return points;
}

const flat = (x: number): Knot => [x, 0, 0];

export const PIECES: readonly TrackPiece[] = [
  {
    // Eine Sperrholzbahn, unter den beiden Bergen je ein flacher Bauklotz.
    id: 'welle',
    name: 'Flache Welle',
    schwere: 1,
    linien: [
      line(flat(0), flat(8), [29, 5, 0], flat(50), [71, 5, 0], flat(92), flat(100)),
    ],
  },
  {
    // Gebogenes Sperrholz über einem kleinen Bücherstapel.
    id: 'huegel',
    name: 'Großer Hügel',
    schwere: 1,
    linien: [line(flat(0), flat(8), [50, 18, 0], flat(92), flat(100))],
  },
  {
    // Sperrholz über zwei Bauklotztürmen, dazwischen ein niedriger Klotz.
    id: 'doppelhuegel',
    name: 'Doppelhügel',
    schwere: 1,
    linien: [
      line(flat(0), flat(8), [34, 8, 0], [50, 5, 0], [66, 8, 0], flat(92), flat(100)),
    ],
  },
  {
    // Sprungbrett aus Sperrholz auf Bauklötzen, gegenüber eine Rampe auf einem Buch.
    id: 'schanze',
    name: 'Schanze mit Lücke',
    schwere: 2,
    linien: [
      line(flat(0), flat(8), [42, 14.5, 0.9]),
      line([66, 9, -0.5], flat(92), flat(100)),
    ],
  },
  {
    // Hoher Absprung auf einem Bücherstapel, Landerampe auf Bauklötzen.
    id: 'hochschanze',
    name: 'Hohe Schanze mit Landerampe',
    schwere: 3,
    linien: [
      line(flat(0), flat(8), [46, 20, 0.88]),
      line([68, 11, -0.55], flat(92), flat(100)),
    ],
  },
  {
    // Sperrholz, das zwischen zwei Büchern durchhängt.
    id: 'mulde',
    name: 'Mulde',
    schwere: 1,
    linien: [line(flat(0), flat(8), [50, -8, 0], flat(92), flat(100))],
  },
  {
    // Durchhängendes Sperrholz mit hochgebogenem Ende auf einem Bauklotz, danach kurze Rampe.
    id: 'muldenschanze',
    name: 'Mulde mit Schanze',
    schwere: 2,
    linien: [
      line(flat(0), flat(8), [32, -8, 0], [62, 9, 0.8]),
      line([76, 5, -0.4], flat(92), flat(100)),
    ],
  },
  {
    // Sperrholz über drei Rundhölzern.
    id: 'wellblech',
    name: 'Drei kurze Wellen',
    schwere: 2,
    linien: [
      line(
        flat(0),
        flat(8),
        [22, 2.2, 0],
        flat(36),
        [50, 2.2, 0],
        flat(64),
        [78, 2.2, 0],
        flat(92),
        flat(100),
      ),
    ],
  },
  {
    // Brett auf zwei Bücherstapeln, Auf- und Abfahrt aus Sperrholz, die Abfahrt endet offen.
    id: 'plateau',
    name: 'Hochplateau auf Büchern',
    schwere: 2,
    linien: [line(flat(0), flat(8), [42, 14, 0], [58, 14, 0], flat(92), flat(100))],
  },
  {
    // Auffahrt auf einen Bücherstapel mit kleiner Lippe, darunter eine Landerampe auf Klötzen.
    id: 'stufe',
    name: 'Stufe nach unten',
    schwere: 2,
    linien: [
      line(flat(0), flat(8), [44, 16, 0], [54, 19, 0.65]),
      line([72, 7, -0.45], flat(92), flat(100)),
    ],
  },
  {
    // Steiles Sprungbrett, weit dahinter ein niedriges Buch mit angelegter Rampe.
    id: 'weitsprung',
    name: 'Lange Lücke mit Plateau',
    schwere: 3,
    linien: [
      line(flat(0), flat(8), [40, 14.5, 0.92]),
      line([66, 4, 0], [73, 4, 0], flat(92), flat(100)),
    ],
  },
  {
    // Halbrohr aus Sperrholz zwischen Bücherstapeln, gegenüber eine kurze Rampe.
    id: 'halfpipe',
    name: 'Tiefe Mulde mit Schwung',
    schwere: 3,
    linien: [
      line(flat(0), flat(8), [33, -8, 0], [68, 16, 0.9]),
      line([80, 3, -0.4], flat(92), flat(100)),
    ],
  },
];
