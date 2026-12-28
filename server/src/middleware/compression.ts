/** Kompression der API-Antworten. Statische Dateien liegen vorkomprimiert vor (http/client.ts). */
import { constants } from 'node:zlib';
import compression from 'compression';
import type { RequestHandler } from 'express';

/**
 * BREACH: Aus der Länge komprimierter Antworten lassen sich Geheimnisse erraten. Deshalb bleiben
 * diese Pfade unkomprimiert: Anmeldung (Token, Nonce) und WG (Einladungscode neben Namen, die
 * andere eingeben).
 */
export const SECRET_PATHS = ['/api/auth', '/api/wg'];

/** Wird mit `app.use(SECRET_PATHS, …)` eingehängt: gleiche Pfadregeln wie beim Routing. */
export const keepUncompressed: RequestHandler = (_req, res, next) => {
  res.locals.uncompressed = true;
  next();
};

/** Ab 1 kB (Vorgabe des Pakets). Brotli Stufe 4: fast so klein wie höher, aber viel schneller. */
export const compressResponses: RequestHandler = compression({
  brotli: { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } },
  filter: (req, res) => !res.locals.uncompressed && compression.filter(req, res),
});
