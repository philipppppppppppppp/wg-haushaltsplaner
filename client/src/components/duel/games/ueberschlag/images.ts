/* Die Fotos des Spiels, geladen und dekodiert, bevor etwas gezeichnet wird. */
import masse from "./bilder/masse.json";

const files = import.meta.glob<string>(
  ["./bilder/*.{avif,webp}", "!./bilder/vorschau.avif"],
  {
    eager: true,
    import: "default",
  },
);

/** Name ohne Endung → Adresse, z. B. `bahnen`. */
export const SOURCES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [
    path.slice("./bilder/".length, path.lastIndexOf(".")),
    url,
  ]),
);

export type Images = Readonly<Record<string, CanvasImageSource>>;

async function load(source: string): Promise<CanvasImageSource> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("Bild fehlt"));
    element.src = source;
  });
  // Als Bitmap bleibt das Bild dekodiert: Ein neues Bahnteil ruckelt beim Auftauchen nicht.
  return "createImageBitmap" in window ? createImageBitmap(image) : image;
}

type Part = (typeof masse.bahn.teile)[keyof typeof masse.bahn.teile];

async function cut(sheet: CanvasImageSource, { x, y, breite, hoehe }: Part) {
  if ("createImageBitmap" in window) {
    return createImageBitmap(sheet as ImageBitmapSource, x, y, breite, hoehe);
  }
  const canvas = document.createElement("canvas");
  canvas.width = breite;
  canvas.height = hoehe;
  canvas
    .getContext("2d")
    ?.drawImage(sheet, x, y, breite, hoehe, 0, 0, breite, hoehe);
  return canvas;
}

/** Alle Bahnteile kommen in einem Bild; hier wird jedes wieder zu `bahn-<Name>`. */
async function split(sheet: CanvasImageSource) {
  const parts = await Promise.all(
    Object.entries(masse.bahn.teile).map(
      async ([name, part]) => [`bahn-${name}`, await cut(sheet, part)] as const,
    ),
  );
  if ("close" in sheet) (sheet as ImageBitmap).close();
  return parts;
}

export async function loadImages(): Promise<Images> {
  const entries = await Promise.all(
    Object.entries(SOURCES).map(async ([name, source]) => {
      const image = await load(source);
      return name === "bahnen" ? split(image) : [[name, image] as const];
    }),
  );
  return Object.fromEntries(entries.flat());
}
