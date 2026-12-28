/*
 * Die wartenden Früchte links neben der Schleuder: zwei nebeneinander, die dritte in der Mulde
 * darauf. Die nächste liegt vorn, bei der Schleuder. Eine vierte zeigt nur die Leiste.
 */
import { FRUITS, type Fruit } from 'spiele/fallobst';

/** Mitte der vorderen Frucht in cm. */
const FRONT = 14.5;
const GAP = 0.15;
/** Die oberste liegt etwas tiefer und dahinter: Die Fotos sind flacher als ihre Kreise. */
const SINK = 1;

export function waitingPlaces(waiting: readonly Fruit[], leftEdge: number) {
  const [a, b, c] = waiting.map((kind) => FRUITS[kind].radius);
  if (a === undefined) return [];
  const span = a + (b ?? 0) + GAP;
  // Auf schmalen Schirmen rückt das Häufchen nach rechts, bis alles im Bild ist.
  const front = Math.max(FRONT, leftEdge + 0.8 + (b ?? 0) + (b === undefined ? a : span));
  const places = [{ x: front, y: a }];
  if (b !== undefined) places.push({ x: front - Math.sqrt(span * span - (a - b) * (a - b)), y: b });
  if (b !== undefined && c !== undefined) {
    const { x, y } = onTop(places[0]!, a, places[1]!, b, c);
    places.push({ x, y: y - SINK });
  }
  return places.map(({ x, y }, i) => ({ kind: waiting[i]!, pose: { x, y, a: 0 } }));
}

/** Der Punkt, an dem eine Kugel mit Radius r beide unteren berührt: oben in der Mulde. */
function onTop(
  front: { x: number; y: number },
  a: number,
  back: { x: number; y: number },
  b: number,
  r: number,
) {
  const dx = front.x - back.x;
  const dy = front.y - back.y;
  const distance = Math.hypot(dx, dy);
  const fromBack = b + r;
  const fromFront = a + r;
  const along = (distance * distance + fromBack * fromBack - fromFront * fromFront) / (2 * distance);
  const up = Math.sqrt(Math.max(0, fromBack * fromBack - along * along));
  const ux = dx / distance;
  const uy = dy / distance;
  return { x: back.x + ux * along - uy * up, y: back.y + uy * along + ux * up };
}
