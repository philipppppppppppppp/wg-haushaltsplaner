/* Aus dem Sammelbild der Bahn müssen wieder dieselben Teile entstehen (#95). */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import masse from './bilder/masse.json';
import { loadImages, SOURCES } from './images';

/** Ein Bild, das sofort geladen ist. */
class Loaded {
  onload: (() => void) | null = null;
  set src(_: string) {
    queueMicrotask(() => this.onload?.());
  }
}

const parts = Object.entries(masse.bahn.teile);
const names = [
  'auto',
  'boden',
  'raeder',
  'raum',
  'schatten',
  ...parts.map(([name]) => `bahn-${name}`),
];

/*
 * Unabhängig von masse.json: die Anordnung aus bildformat.plaetze (4 Spalten zu 1016 px, Rand 8).
 * In der letzten Zeile steht nach dem schmalen Start das breite Ziel.
 */
const rows = [
  ['welle', 'huegel', 'doppelhuegel', 'schanze'],
  ['hochschanze', 'mulde', 'muldenschanze', 'wellblech'],
  ['plateau', 'stufe', 'weitsprung', 'halfpipe'],
  ['start', 'ziel'],
];
const widths: Record<string, number> = { start: 600, ziel: 1600 };
const boxes = Object.fromEntries(
  rows.flatMap((row, line) =>
    row.map((name, column) => [
      name,
      [8 + column * 1016, 8 + line * 386, widths[name] ?? 1000, 370] as const,
    ]),
  ),
);

/** Breite und Höhe aus der `ispe`-Box der AVIF-Datei. */
function sheetSize() {
  const file = readFileSync(`${import.meta.dirname}/bilder/bahnen.avif`);
  const at = file.indexOf('ispe');
  expect(at).toBeGreaterThan(0);
  return [file.readUInt32BE(at + 8), file.readUInt32BE(at + 12)] as const;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Bilder von „Überschlag“', () => {
  it('sind höchstens sechs Dateien', () => {
    expect(Object.keys(SOURCES).sort()).toEqual([
      'auto',
      'bahnen',
      'boden',
      'raeder',
      'raum',
      'schatten',
    ]);
  });

  it('schneidet jedes Bahnteil an seiner Stelle aus', async () => {
    vi.stubGlobal('Image', Loaded);
    const close = vi.fn();
    const bitmap = vi.fn((_: unknown, ...box: number[]) => Promise.resolve({ box, close }));
    vi.stubGlobal('createImageBitmap', bitmap);
    const images = await loadImages();
    expect(Object.keys(images).sort()).toEqual([...names].sort());
    expect(parts.map(([name]) => name).sort()).toEqual(Object.keys(boxes).sort());
    for (const [name, box] of Object.entries(boxes)) {
      expect(images[`bahn-${name}`], name).toMatchObject({ box });
    }
    expect(close).toHaveBeenCalledOnce();
  });

  it('hat Ausschnitte, die im Sammelbild liegen und sich nicht überlappen', () => {
    const [width, height] = sheetSize();
    for (const [name, { x, y, breite, hoehe }] of parts) {
      expect(x >= 0 && y >= 0 && x + breite <= width && y + hoehe <= height, name).toBe(true);
      for (const [other, b] of parts) {
        const apart =
          x + breite <= b.x || b.x + b.breite <= x || y + hoehe <= b.y || b.y + b.hoehe <= y;
        expect(name === other || apart, `${name} und ${other}`).toBe(true);
      }
    }
  });

  it('kommt ohne createImageBitmap aus', async () => {
    vi.stubGlobal('Image', Loaded);
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage,
    } as never);
    const images = await loadImages();
    expect(Object.keys(images).sort()).toEqual([...names].sort());
    expect(drawImage).toHaveBeenCalledTimes(parts.length);
    const [name, { x, y, breite, hoehe }] = parts[0]!;
    expect(images[`bahn-${name}`]).toMatchObject({
      width: breite,
      height: hoehe,
    });
    expect(drawImage.mock.calls[0]!.slice(1)).toEqual([x, y, breite, hoehe, 0, 0, breite, hoehe]);
  });
});
