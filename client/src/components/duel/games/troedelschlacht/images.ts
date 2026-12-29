/* Die Fotos des Spiels, geladen und dekodiert, bevor etwas gezeichnet wird. */
const files = import.meta.glob<string>(
  ["./bilder/*.{avif,webp}", "!./bilder/vorschau.avif"],
  {
    eager: true,
    import: "default",
  },
);

/** Name ohne Endung → Adresse, z. B. `figuren`. */
export const SOURCES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [
    path.slice("./bilder/".length, path.lastIndexOf(".")),
    url,
  ]),
);

export type Atlas =
  "buehne" | "figuren" | "schatten" | "scheiben" | "uhren" | "kugel";

export type Images = Readonly<
  Record<Atlas, CanvasImageSource & { width: number; height: number }>
>;

function load(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("Bild fehlt"));
    element.src = source;
  });
}

/** Schwarze, durchscheinende Bildpunkte sind der mitgerenderte Schatten. */
function isShadow(data: Uint8ClampedArray, i: number): boolean {
  return (
    data[i + 3]! < 245 &&
    data[i]! < 14 &&
    data[i + 1]! < 14 &&
    data[i + 2]! < 14
  );
}

/**
 * Trennt die Figuren von ihrem Schatten, damit beim Hoppeln der Schatten liegen bleibt. Geht das
 * nicht (kein Zugriff auf die Bildpunkte), bleibt beides zusammen.
 */
function split(image: HTMLImageElement) {
  const sheet = () => {
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    return canvas;
  };
  const body = sheet();
  const shadow = sheet();
  const from = body.getContext("2d", { willReadFrequently: true });
  const to = shadow.getContext("2d");
  from?.drawImage(image, 0, 0);
  const pixels = from?.getImageData?.(0, 0, image.width, image.height);
  if (!from || !to || !pixels) return { figuren: image, schatten: shadow };
  const dark = to.createImageData(image.width, image.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    if (!isShadow(pixels.data, i)) continue;
    dark.data[i + 3] = pixels.data[i + 3]!;
    pixels.data[i + 3] = 0;
  }
  from.putImageData(pixels, 0, 0);
  to.putImageData(dark, 0, 0);
  return { figuren: body, schatten: shadow };
}

export async function loadImages(): Promise<Images> {
  const [buehne, figuren, scheiben, uhren, kugel] = await Promise.all(
    ["buehne", "figuren", "scheiben", "uhren", "kugel"].map((name) =>
      load(SOURCES[name]!),
    ),
  );
  return {
    buehne: buehne!,
    scheiben: scheiben!,
    uhren: uhren!,
    kugel: kugel!,
    ...split(figuren!),
  };
}
