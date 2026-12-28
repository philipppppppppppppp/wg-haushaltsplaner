/* Die Fotos des Spiels, geladen und dekodiert, bevor etwas gezeichnet wird. */
const files = import.meta.glob<string>(['./bilder/*.webp', '!./bilder/vorschau.webp'], {
  eager: true,
  import: 'default',
});

/** Name ohne Endung → Adresse, z. B. `bahn-welle`. */
export const SOURCES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.slice('./bilder/'.length, -'.webp'.length), url]),
);

export type Images = Readonly<Record<string, CanvasImageSource>>;

async function load(source: string): Promise<CanvasImageSource> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('Bild fehlt'));
    element.src = source;
  });
  // Als Bitmap bleibt das Bild dekodiert: Ein neues Bahnteil ruckelt beim Auftauchen nicht.
  return 'createImageBitmap' in window ? createImageBitmap(image) : image;
}

export async function loadImages(): Promise<Images> {
  const entries = await Promise.all(
    Object.entries(SOURCES).map(async ([name, source]) => [name, await load(source)] as const),
  );
  return Object.fromEntries(entries);
}
