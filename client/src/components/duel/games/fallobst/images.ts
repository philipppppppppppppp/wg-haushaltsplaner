/* Die Fotos des Spiels, geladen, bevor etwas gezeichnet wird. */
import buehne from './bilder/buehne.webp';
import gegenstaende from './bilder/gegenstaende.webp';
import schatten from './bilder/schatten.webp';
import hinten from './bilder/schleuder-hinten.webp';
import vorn from './bilder/schleuder-vorn.webp';

export const SOURCES = { buehne, gegenstaende, schatten, hinten, vorn };

export type Images = Record<keyof typeof SOURCES, CanvasImageSource>;

function load(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Bild fehlt'));
    image.src = source;
  });
}

export async function loadImages(): Promise<Images> {
  const entries = await Promise.all(
    Object.entries(SOURCES).map(async ([name, source]) => [name, await load(source)] as const),
  );
  return Object.fromEntries(entries) as Images;
}
