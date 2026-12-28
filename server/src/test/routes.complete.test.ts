/**
 * Jede Operation des Vertrags hat eine Route. Ein neuer Bereich im Vertrag, dessen Routen noch
 * fehlen, lässt den Test scheitern.
 */
import request from 'supertest';
import { apiApp, operations, urlOf } from './apiApp.js';
import { contract } from './contract.js';

const NO_ROUTE = 'Diesen API-Pfad gibt es nicht.';

const api = apiApp();

async function hasRoute(method: ReturnType<typeof operations>[number]['method'], url: string) {
  const res = await request(api.app)[method](url).set('X-WG-Client', 'web');
  return (res.body as { error?: { message: string } }).error?.message !== NO_ROUTE;
}

const tags = [
  ...new Set(Object.values(contract.paths).flatMap((m) => Object.values(m).map((o) => o.tags[0]!))),
];

it.each(operations(tags))('Q-KO-1: $method $template hat eine Route', async (entry) => {
  expect(await hasRoute(entry.method, urlOf(entry.template))).toBe(true);
});

it('unbekannte Adressen antworten im selben Fehlerformat', async () => {
  for (const url of ['/api/gibt-es-nicht', '/api/tasks/1/gibt-es-nicht']) {
    const res = await request(api.app).get(url);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: 'NICHT_GEFUNDEN', message: NO_ROUTE } });
  }
});
