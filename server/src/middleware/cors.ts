/** CORS mit fester Liste, ohne „*“ und ohne Cookies (Login-Konzept Abschnitt 5). */
import type { RequestHandler } from 'express';

export function cors(origins: readonly string[]): RequestHandler {
  return (req, res, next) => {
    res.vary('Origin');
    const origin = req.get('origin');
    if (!origin || !origins.includes(origin)) {
      next();
      return;
    }
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Access-Control-Expose-Headers', 'Retry-After');
    if (req.method !== 'OPTIONS') {
      next();
      return;
    }
    res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE');
    res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-WG-Client');
    res.set('Access-Control-Max-Age', '600');
    res.status(204).end();
  };
}
