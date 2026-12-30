/*
 * Build-Schritt: Die Schrift steht schon im HTML, statt erst beim Lesen des CSS entdeckt zu
 * werden. Der Name mit Prüfsumme kommt aus dem Build.
 */
import type { Plugin } from 'vite';

/** Nur der Grundzeichensatz; „latin-ext“ lädt der Browser erst, wenn ein solches Zeichen vorkommt. */
const FONT = /(^|\/)hanken-grotesk-latin-wght-normal-[^/]+\.woff2$/;

export function fontPreload(): Plugin {
  let base = '/';
  return {
    name: 'wg-font-preload',
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle }) {
        return Object.keys(bundle ?? {})
          .filter((file) => FONT.test(file))
          .map((file) => ({
            tag: 'link',
            attrs: {
              rel: 'preload',
              as: 'font',
              type: 'font/woff2',
              // Früh anfragen, aber hinter CSS und Code: Mit voller Vorfahrt kam das erste Bild
              // bei Fast 3G rund 0,15 s später.
              fetchpriority: 'low',
              href: `${base}${file}`,
              // Schriften holt der Browser immer im CORS-Modus; sonst lüde er zweimal.
              crossorigin: true,
            },
            injectTo: 'head' as const,
          }));
      },
    },
  };
}
