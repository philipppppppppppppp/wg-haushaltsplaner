/** Liefert den gebauten Client aus: vorkomprimiert, wenn möglich, und mit Cache-Regeln. */
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';

/** Vite setzt in die Namen unter /assets eine Prüfsumme: neuer Inhalt heißt neuer Name. */
const FOREVER = 'public, max-age=31536000, immutable';
/** Speichern erlaubt, aber vor jeder Nutzung nachfragen (ETag, Antwort 304). */
const REVALIDATE = 'no-cache';

/** In dieser Reihenfolge, Brotli ist kleiner. */
const ENCODINGS = [
  { name: 'br', suffix: '.br' },
  { name: 'gzip', suffix: '.gz' },
] as const;

type Variants = ReadonlyMap<string, readonly (typeof ENCODINGS)[number][]>;

/**
 * Vorkomprimierte Dateien, die beim Start da sind, je URL-Pfad. Nur diese Pfade werden je
 * ausgeliefert, deshalb ist kein Ausbruch aus dem Ordner möglich.
 */
function findVariants(dir: string): Variants {
  const files = new Set(
    readdirSync(dir, { recursive: true, encoding: 'utf8' }).map((file) =>
      file.split(path.sep).join('/'),
    ),
  );
  const variants = new Map<string, (typeof ENCODINGS)[number][]>();
  for (const file of files) {
    const found = ENCODINGS.filter(({ suffix }) => files.has(`${file}${suffix}`));
    if (found.length > 0) variants.set(`/${file}`, found);
  }
  return variants;
}

const cacheFor = (urlPath: string) => (urlPath.startsWith('/assets/') ? FOREVER : REVALIDATE);

function createSender(dir: string, variants: Variants) {
  /** Schickt die passende komprimierte Fassung. Sonst `next`, dann kommt die Datei selbst. */
  return (urlPath: string, req: Request, res: Response, next: NextFunction): void => {
    const found = variants.get(urlPath);
    if (!found) return next();
    res.vary('Accept-Encoding');
    // Teilabrufe (Range) beziehen sich auf die unkomprimierte Datei.
    const match = req.headers.range
      ? undefined
      : found.find(({ name }) => req.acceptsEncodings(name) === name);
    if (!match) return next();
    res.type(path.extname(urlPath));
    res.set({ 'Content-Encoding': match.name, 'Cache-Control': cacheFor(urlPath) });
    res.sendFile(`.${urlPath}${match.suffix}`, { root: dir }, (error) => {
      if (!error || res.headersSent) return;
      // Die Datei fehlt inzwischen (neu gebaut): unkomprimiert weiter.
      res.removeHeader('Content-Encoding');
      next();
    });
  };
}

/** Unbekannte Seitenpfade bekommen index.html (SPA). */
export function serveClient(app: Express, dir: string): void {
  if (!existsSync(path.join(dir, 'index.html'))) return;
  const sendCompressed = createSender(dir, findVariants(dir));

  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    sendCompressed(req.path, req, res, next);
  });
  app.use(
    express.static(dir, {
      index: false,
      cacheControl: false,
      setHeaders: (res, file) => {
        const urlPath = `/${path.relative(dir, file).split(path.sep).join('/')}`;
        res.setHeader('Cache-Control', cacheFor(urlPath));
      },
    }),
  );
  app.get(/^(?!\/(api|assets)(\/|$))/, (req, res, next) => {
    sendCompressed('/index.html', req, res, () => {
      res.set('Cache-Control', REVALIDATE);
      res.sendFile('index.html', { root: dir, cacheControl: false }, (error) => {
        if (error && !res.headersSent) next(error);
      });
    });
  });
  // Fehlt ein Asset (etwa nach einem Update), darf sich der Browser das nicht merken.
  app.use('/assets', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
}
