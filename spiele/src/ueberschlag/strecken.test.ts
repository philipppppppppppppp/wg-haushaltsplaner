import { readFileSync } from 'node:fs';
import { WHEEL_RADIUS } from './auto.js';
import { buildTrack, layout, nearest, PIECES_PER_RIDE, START_LENGTH } from './bahn.js';
import { PIECE_LENGTH, PIECES, type Point } from './strecken.js';

const length = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Radius des Kreises durch drei Punkte. */
function radius(a: Point, b: Point, c: Point) {
  const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  return (length(a, b) * length(b, c) * length(a, c)) / (2 * area);
}

describe('Streckenteile', () => {
  it('zwölf verschiedene Teile aller Schweren', () => {
    expect(new Set(PIECES.map((p) => p.id)).size).toBe(12);
    expect(new Set(PIECES.map((p) => p.schwere))).toEqual(new Set([1, 2, 3]));
  });

  it.each(PIECES)('$id ist gebogenes Sperrholz in den Maßen', ({ linien }) => {
    expect(linien[0]![0]).toEqual([0, 0]);
    expect(linien.at(-1)!.at(-1)).toEqual([PIECE_LENGTH, 0]);
    linien.forEach((line, i) => {
      // Ein Loch, keine Überlappung.
      if (i > 0) expect(line[0]![0]).toBeGreaterThan(linien[i - 1]!.at(-1)![0] + WHEEL_RADIUS);
      line.forEach(([x, y], j) => {
        if (x <= 8 || x >= PIECE_LENGTH - 8) expect(y).toBe(0);
        expect(y).toBeGreaterThanOrEqual(-8);
        expect(y).toBeLessThanOrEqual(30);
        if (j === 0) return;
        const before = line[j - 1]!;
        expect(length(before, [x, y])).toBeGreaterThan(1.5);
        expect(length(before, [x, y])).toBeLessThan(2.1);
        expect(Math.abs((y - before[1]) / (x - before[0]))).toBeLessThanOrEqual(1);
        if (j > 1) expect(radius(line[j - 2]!, before, [x, y])).toBeGreaterThanOrEqual(14);
      });
    });
  });

  it('die JSON-Datei für die Bilder ist auf demselben Stand', () => {
    const file = new URL(
      '../../../docs/design/spiele/render/ueberschlag-strecken.json',
      import.meta.url,
    );
    expect(JSON.parse(readFileSync(file, 'utf8')).teile).toEqual(PIECES);
  });
});

describe('Bahn aus der Startzahl', () => {
  const schwere = (id: string) => PIECES.find((p) => p.id === id)!.schwere;

  it('26 Teile, leichte zuerst, nie zweimal dasselbe hintereinander', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const ids = layout(seed);
      expect(ids).toHaveLength(PIECES_PER_RIDE);
      ids.forEach((id, i) => expect(id).not.toBe(ids[i - 1]));
      expect(ids.slice(0, 5).map(schwere)).toEqual([1, 1, 1, 1, 1]);
      expect(ids.slice(14).every((id) => schwere(id) > 1)).toBe(true);
    }
    expect(layout(7)).toEqual(layout(7));
    expect(layout(7)).not.toEqual(layout(8));
  });

  it('beginnt mit Gerade, endet im Zielstück und kennt seine Löcher', () => {
    const track = buildTrack(['schanze']);
    expect(track.pieces).toEqual([{ id: 'schanze', x: START_LENGTH }]);
    expect(track.finish).toBeGreaterThan(START_LENGTH + PIECE_LENGTH);
    expect(nearest(track, 10, 1, 2)).toEqual({ distance: 1, nx: 0, ny: 1 });
    expect(nearest(track, 10, 0, 2).distance).toBe(0);
    expect(nearest(track, START_LENGTH + 51, 8, 2).distance).toBe(Infinity);
    expect(nearest(track, -50, 0, 2).distance).toBe(Infinity);
    expect(nearest(track, track.length + 50, 0, 2).distance).toBe(Infinity);
  });
});
