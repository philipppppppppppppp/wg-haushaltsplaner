/**
 * Jede Operation des Vertrags hat eine Route. Bereiche, die noch nicht gebaut sind, stehen in
 * PENDING; wer sie baut (#27, #29, #31 …), streicht nur den Eintrag. Ein Eintrag, dessen Routen
 * es schon gibt, lässt den Test scheitern.
 */
import request from 'supertest';
import { apiApp, operations, urlOf } from './apiApp.js';
import { contract } from './contract.js';

const PENDING = ['duell', 'kosten', 'aufteilung', 'einkauf', 'anwesenheit', 'datenschutz'];

const NO_ROUTE = 'Diesen API-Pfad gibt es nicht.';

const api = apiApp();

async function hasRoute(method: ReturnType<typeof operations>[number]['method'], url: string) {
  const res = await request(api.app)[method](url).set('X-WG-Client', 'web');
  return (res.body as { error?: { message: string } }).error?.message !== NO_ROUTE;
}

const tags = [
  ...new Set(Object.values(contract.paths).flatMap((m) => Object.values(m).map((o) => o.tags[0]!))),
];

it('Q-KO-1: die Ausnahmeliste nennt nur Bereiche, die es im Vertrag gibt', () => {
  expect(PENDING.filter((tag) => !tags.includes(tag))).toEqual([]);
});

it.each(operations(tags))(
  'Q-KO-1: $method $template hat eine Route (außer ausstehende Bereiche)',
  async ({ method, template, op }) => {
    expect(await hasRoute(method, urlOf(template))).toBe(!PENDING.includes(op.tags[0]!));
  },
);

it('unbekannte Adressen antworten im selben Fehlerformat', async () => {
  for (const url of ['/api/gibt-es-nicht', '/api/tasks/1/gibt-es-nicht']) {
    const res = await request(api.app).get(url);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: 'NICHT_GEFUNDEN', message: NO_ROUTE } });
  }
});
