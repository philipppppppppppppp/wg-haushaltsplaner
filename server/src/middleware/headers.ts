/** Sicherheits-Header nach Login-Konzept Abschnitt 9. */
import type { RequestHandler } from 'express';
import helmet from 'helmet';
import type { Config } from '../config.js';

const GOOGLE = 'https://accounts.google.com/gsi/';
const APPLE_SCRIPT = 'https://appleid.cdn-apple.com';
const APPLE = 'https://appleid.apple.com';

function directives(google: boolean, apple: boolean) {
  const only = (active: boolean, ...sources: string[]) => (active ? sources : []);
  const frames = [...only(google, GOOGLE), ...only(apple, APPLE)];
  return {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", ...only(google, `${GOOGLE}client`), ...only(apple, APPLE_SCRIPT)],
    styleSrc: ["'self'", "'unsafe-inline'", ...only(google, `${GOOGLE}style`)],
    imgSrc: ["'self'", 'data:'],
    fontSrc: ["'self'"],
    connectSrc: ["'self'", ...frames],
    ...(frames.length > 0 && { frameSrc: frames }),
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    frameAncestors: ["'none'"],
  };
}

export function securityHeaders(config: Config): RequestHandler {
  const google = config.googleClientIds.length > 0;
  const apple = config.appleClientIds.length > 0;
  const social = google || apple;
  return helmet({
    // Ohne helmet-Vorgaben, damit genau die Werte aus dem Konzept gelten (kein
    // upgrade-insecure-requests: Tests im Heimnetz laufen über http).
    contentSecurityPolicy: { useDefaults: false, directives: directives(google, apple) },
    strictTransportSecurity: { maxAge: 31_536_000, includeSubDomains: true },
    referrerPolicy: { policy: google ? 'strict-origin-when-cross-origin' : 'no-referrer' },
    crossOriginOpenerPolicy: { policy: social ? 'same-origin-allow-popups' : 'same-origin' },
  });
}

/** Antworten der API enthalten persönliche Daten und gehören in keinen Zwischenspeicher. */
export const noStore: RequestHandler = (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};
