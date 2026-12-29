/* Aus dem Sammelbild der Bahn müssen wieder dieselben Teile entstehen (#95). */
import { afterEach, describe, expect, it, vi } from "vitest";
import masse from "./bilder/masse.json";
import { loadImages, SOURCES } from "./images";

/** Ein Bild, das sofort geladen ist. */
class Loaded {
  onload: (() => void) | null = null;
  set src(_: string) {
    queueMicrotask(() => this.onload?.());
  }
}

const parts = Object.entries(masse.bahn.teile);
const names = [
  "auto",
  "boden",
  "raeder",
  "raum",
  "schatten",
  ...parts.map(([name]) => `bahn-${name}`),
];

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Bilder von „Überschlag“", () => {
  it("sind höchstens sechs Dateien", () => {
    expect(Object.keys(SOURCES).sort()).toEqual([
      "auto",
      "bahnen",
      "boden",
      "raeder",
      "raum",
      "schatten",
    ]);
  });

  it("schneidet jedes Bahnteil an seiner Stelle aus", async () => {
    vi.stubGlobal("Image", Loaded);
    const close = vi.fn();
    const bitmap = vi.fn((_: unknown, ...box: number[]) =>
      Promise.resolve({ box, close }),
    );
    vi.stubGlobal("createImageBitmap", bitmap);
    const images = await loadImages();
    expect(Object.keys(images).sort()).toEqual([...names].sort());
    for (const [name, { x, y, breite, hoehe }] of parts) {
      expect(images[`bahn-${name}`]).toMatchObject({
        box: [x, y, breite, hoehe],
      });
    }
    expect(close).toHaveBeenCalledOnce();
  });

  it("kommt ohne createImageBitmap aus", async () => {
    vi.stubGlobal("Image", Loaded);
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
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
    expect(drawImage.mock.calls[0]!.slice(1)).toEqual([
      x,
      y,
      breite,
      hoehe,
      0,
      0,
      breite,
      hoehe,
    ]);
  });
});
