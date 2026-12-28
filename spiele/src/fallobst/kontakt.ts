/*
 * Wo sich zwei Körper berühren. Vieleck gegen Vieleck wie in Box2D-Lite (trennende Achsen, dann die
 * anliegende Kante zuschneiden), Kreise über den nächsten Punkt. `feature` erkennt einen
 * Berührpunkt im nächsten Schritt wieder.
 */
import type { Body, Vec } from './koerper.js';

/** Bis zu diesem Abstand gilt es schon als Berührung: Ruhende Stapel bleiben verbunden. */
export const MARGIN = 0.05;

export interface Point {
  x: number;
  y: number;
  /** Abstand, negativ bei Überschneidung. */
  sep: number;
  feature: number;
}

export interface Contact {
  /** Richtung von A nach B. */
  nx: number;
  ny: number;
  points: Point[];
}

function circles(a: Body, b: Body): Contact | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const sep = distance - a.reach - b.reach;
  if (sep > MARGIN) return null;
  const nx = distance > 0 ? dx / distance : 0;
  const ny = distance > 0 ? dy / distance : 1;
  return { nx, ny, points: [{ x: a.x + nx * a.reach, y: a.y + ny * a.reach, sep, feature: 0 }] };
}

/** Die Seite, von der der Punkt (im Raum des Vielecks) am weitesten entfernt ist. */
function outermost(shape: Body, x: number, y: number) {
  let index = 0;
  let sep = -Infinity;
  shape.normals.forEach((n, i) => {
    const v = shape.corners[i]!;
    const d = n.x * (x - v.x) + n.y * (y - v.y);
    if (d > sep) {
      sep = d;
      index = i;
    }
  });
  return { index, sep };
}

/** Nächster Punkt auf dem Vieleck und Richtung zum Kreis, beides im Raum des Vielecks. */
function nearest(shape: Body, x: number, y: number) {
  const { index, sep } = outermost(shape, x, y);
  const n = shape.normals[index]!;
  // Mittelpunkt im Vieleck: zur nächsten Seite hinaus.
  if (sep <= 0) return { cx: x - n.x * sep, cy: y - n.y * sep, nx: n.x, ny: n.y, distance: sep };
  const p = shape.corners[index]!;
  const q = shape.corners[(index + 1) % shape.corners.length]!;
  const ex = q.x - p.x;
  const ey = q.y - p.y;
  const t = Math.max(0, Math.min(1, ((x - p.x) * ex + (y - p.y) * ey) / (ex * ex + ey * ey)));
  const cx = p.x + t * ex;
  const cy = p.y + t * ey;
  const distance = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
  return { cx, cy, nx: (x - cx) / distance, ny: (y - cy) / distance, distance };
}

/** Vieleck A, Kreis B. */
function shapeCircle(shape: Body, ball: Body): Contact | null {
  const dx = ball.x - shape.x;
  const dy = ball.y - shape.y;
  const local = nearest(shape, shape.c * dx + shape.s * dy, -shape.s * dx + shape.c * dy);
  const sep = local.distance - ball.reach;
  if (sep > MARGIN) return null;
  const nx = shape.c * local.nx - shape.s * local.ny;
  const ny = shape.s * local.nx + shape.c * local.ny;
  const x = shape.x + shape.c * local.cx - shape.s * local.cy;
  const y = shape.y + shape.s * local.cx + shape.c * local.cy;
  return { nx, ny, points: [{ x, y, sep, feature: 0 }] };
}

/** Ecken und Normalen in Weltlage. */
function placed(body: Body) {
  const { c, s } = body;
  return {
    corners: body.corners.map((v) => ({
      x: body.x + c * v.x - s * v.y,
      y: body.y + s * v.x + c * v.y,
    })),
    normals: body.normals.map((n) => ({ x: c * n.x - s * n.y, y: s * n.x + c * n.y })),
  };
}

type Outline = ReturnType<typeof placed>;

/** Die Kante von `own`, die am deutlichsten an `other` vorbeisieht; null, wenn sie trennt. */
function separation(own: Outline, other: Outline) {
  let edge = 0;
  let sep = -Infinity;
  for (let i = 0; i < own.normals.length; i += 1) {
    const n = own.normals[i]!;
    const v = own.corners[i]!;
    let lowest = Infinity;
    for (const w of other.corners) {
      lowest = Math.min(lowest, n.x * (w.x - v.x) + n.y * (w.y - v.y));
    }
    if (lowest > MARGIN) return null;
    if (lowest > sep) {
      sep = lowest;
      edge = i;
    }
  }
  return { edge, sep };
}

/** Ein Eckpunkt mit den Kanten (Nummer + 1, 0 für keine) der Bezugs- und der anderen Form. */
interface Vertex extends Vec {
  ref: number;
  inc: number;
}

/** Die Kante der anderen Form, die der Bezugsfläche am stärksten entgegenschaut. */
function incidentEdge(other: Outline, n: Vec): Vertex[] {
  let edge = 0;
  let against = Infinity;
  other.normals.forEach((m, i) => {
    const d = m.x * n.x + m.y * n.y;
    if (d < against) {
      against = d;
      edge = i;
    }
  });
  const count = other.corners.length;
  const before = (edge + count - 1) % count;
  const after = (edge + 1) % count;
  // Jede Ecke gehört zu zwei Kanten.
  return [
    { ...other.corners[edge]!, ref: 0, inc: (before + 1) * 10 + edge + 1 },
    { ...other.corners[after]!, ref: 0, inc: (edge + 1) * 10 + after + 1 },
  ];
}

/** Behält den Teil der Strecke auf der erlaubten Seite der Ebene (t·v <= offset). */
function clip(points: Vertex[], t: Vec, offset: number, side: number): Vertex[] {
  const [p, q] = points as [Vertex, Vertex];
  const d0 = t.x * p.x + t.y * p.y - offset;
  const d1 = t.x * q.x + t.y * q.y - offset;
  const kept = points.filter((_v, i) => (i === 0 ? d0 : d1) <= 0);
  if (d0 * d1 < 0) {
    const share = d0 / (d0 - d1);
    const x = p.x + share * (q.x - p.x);
    const y = p.y + share * (q.y - p.y);
    // Neuer Punkt: Seitenkante der Bezugsform trifft die Kante der anderen (die beide teilen).
    kept.push({ x, y, ref: side + 1, inc: p.inc % 10 });
  }
  return kept;
}

/** Die Berührpunkte, wenn die Kante `edge` von `own` die Bezugsfläche stellt. */
function manifold(own: Outline, other: Outline, edge: number, flipped: boolean): Contact | null {
  const count = own.corners.length;
  const n = own.normals[edge]!;
  const v1 = own.corners[edge]!;
  const v2 = own.corners[(edge + 1) % count]!;
  // Entlang der Bezugskante, von v1 nach v2.
  const t = { x: -n.y, y: n.x };
  let cut = incidentEdge(other, n);
  cut = clip(cut, { x: -t.x, y: -t.y }, -(t.x * v1.x + t.y * v1.y), (edge + count - 1) % count);
  if (cut.length < 2) return null;
  cut = clip(cut, t, t.x * v2.x + t.y * v2.y, (edge + 1) % count);
  if (cut.length < 2) return null;
  const front = n.x * v1.x + n.y * v1.y;
  const points: Point[] = [];
  for (const v of cut) {
    const sep = n.x * v.x + n.y * v.y - front;
    if (sep > MARGIN) continue;
    // Gleiche Kennung, egal welche Form gerade die Bezugsfläche stellt.
    const feature = flipped ? v.inc * 1000 + v.ref : v.ref * 1000 + v.inc;
    points.push({ x: v.x - sep * n.x, y: v.y - sep * n.y, sep, feature });
  }
  const sign = flipped ? -1 : 1;
  return points.length ? { nx: sign * n.x, ny: sign * n.y, points } : null;
}

/** So viel deutlicher muss Bs Fläche sein, damit sie die Bezugsfläche stellt. */
const PREFER = 0.02;

function shapes(a: Body, b: Body): Contact | null {
  const first = placed(a);
  const second = placed(b);
  const fromA = separation(first, second);
  if (!fromA) return null;
  const fromB = separation(second, first);
  if (!fromB) return null;
  const byA = () => manifold(first, second, fromA.edge, false);
  const byB = () => manifold(second, first, fromB.edge, true);
  // Bei fast Gleichstand stellt A die Bezugsfläche: So springt sie nicht hin und her. Schräge
  // Kanten können an der gewählten Fläche vorbeizeigen, dann gilt die andere.
  return fromB.sep > fromA.sep + PREFER ? (byB() ?? byA()) : (byA() ?? byB());
}

/** Berührung zweier Körper, sonst null. Die Normale zeigt von a nach b. */
export function collide(a: Body, b: Body): Contact | null {
  if (a.circle && b.circle) return circles(a, b);
  if (b.circle) return shapeCircle(a, b);
  if (!a.circle) return shapes(a, b);
  const swapped = shapeCircle(b, a);
  return swapped && { ...swapped, nx: -swapped.nx, ny: -swapped.ny };
}
