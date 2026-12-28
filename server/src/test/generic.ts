/**
 * Die Fälle, die für jede Operation gleich sind: 401, 403 CSRF, 409 KEINE_WG, 400 bei kaputtem
 * JSON, 413, 429 und „nie 500“ bei leeren oder falschen Eingaben. Jede Routen-Testdatei ruft
 * das für ihren Bereich auf; die Liste der Operationen kommt aus openapi.yaml.
 */
import request, { type Test } from 'supertest';
import { apiApp, call, operations, urlOf, type ContractLog, type Entry } from './apiApp.js';
import { contract, expectContract } from './contract.js';

const BIG = JSON.stringify({ wert: 'x'.repeat(110_000) });

const isPublic = ({ op }: Entry) =>
  op.security !== undefined &&
  (op.security.length === 0 || Object.keys(op.security[0]!).length === 0);

const lists = ({ op }: Entry, status: number) => String(status) in op.responses;

const raw = (test: Test, body: string) => test.set('Content-Type', 'application/json').send(body);

interface BodySchema {
  $ref?: string;
  properties?: object;
  oneOf?: BodySchema[];
}

/** Alle Feldnamen eines Schemas, bei oneOf die aller Formen. */
function fieldNames(schema: BodySchema): string[] {
  const name = schema.$ref?.split('/').pop();
  const target = name ? (contract.components.schemas[name] as BodySchema) : schema;
  const nested = (target.oneOf ?? []).flatMap(fieldNames);
  return [...new Set([...Object.keys(target.properties ?? {}), ...nested])];
}

/** Alle Feldnamen des Bodys laut Vertrag. */
function bodyFields({ op }: Entry): string[] {
  const schema = op.requestBody?.content?.['application/json'].schema as BodySchema | undefined;
  return schema ? fieldNames(schema) : [];
}

/** Leere, falsch geformte und falsch getypte Eingaben. */
function badBodies(entry: Entry): string[] {
  const fields = bodyFields(entry);
  const filled = (value: unknown) =>
    JSON.stringify(Object.fromEntries(fields.map((field) => [field, value])));
  const always = ['', '[]', '[1]', '{"unbekannt":1}', '"text"', 'null', '{"__proto__":{"a":1}}'];
  if (fields.length === 0) return always;
  const values = [null, '', '   ', 0, -1, 1.5, 1e300, true, [], {}, 'x'.repeat(5000), '\u0000'];
  return [...always, '{}', ...values.map(filled)];
}

export function genericCases(log: ContractLog, tags: readonly string[]): void {
  const all = operations(tags);
  const api = apiApp();
  const [admin] = api.household('Admin');
  const loner = api.user('Solo');

  const anonymous = ({ method, template }: Entry) =>
    request(api.app)[method](urlOf(template)).set('X-WG-Client', 'web');

  it('Q-SE-3, AK-A-3c: ohne oder mit ungültiger Anmeldung 401', async () => {
    for (const entry of all.filter((e) => !isPublic(e))) {
      await log.check(anonymous(entry), 401, 'NICHT_ANGEMELDET');
      const forged = { id: 0, token: 'gibt-es-nicht' };
      await log.check(
        call(api, forged, entry.method, urlOf(entry.template)),
        401,
        'NICHT_ANGEMELDET',
      );
    }
  });

  it('AK-A-3d: ändernde Anfrage ohne X-WG-Client wird mit 403 CSRF abgelehnt', async () => {
    for (const { method, template } of all.filter((e) => e.method !== 'get')) {
      await log.check(request(api.app)[method](urlOf(template)), 403, 'CSRF');
    }
  });

  it('AK-A-4f: ohne WG 409 KEINE_WG', async () => {
    const needWg = all.filter((e) =>
      ['wg', 'uebersicht', 'haushaltsplan', 'tausch', 'duell'].includes(e.op.tags[0]!),
    );
    for (const { method, template, op } of needWg) {
      if (op.operationId === 'createWg' || op.operationId === 'joinWg') continue;
      await log.check(call(api, loner, method, urlOf(template)), 409, 'KEINE_WG');
    }
  });

  it('Q-ZU-1: kaputtes JSON 400, zu große Anfrage 413', async () => {
    for (const entry of all.filter((e) => e.method !== 'get')) {
      const send = () => call(api, admin!, entry.method, urlOf(entry.template));
      if (lists(entry, 400)) await log.check(raw(send(), '{kaputt'), 400, 'UNGUELTIGE_EINGABE');
      if (lists(entry, 413)) await log.check(raw(send(), BIG), 413, 'ZU_GROSS');
    }
  });

  it('Q-ZU-1: leere und falsche Eingaben ergeben nie 500', { timeout: 30_000 }, async () => {
    for (const entry of all.filter((e) => e.method !== 'get')) {
      for (const body of badBodies(entry)) {
        // Jedes Mal frisch: Abmelden beendet die Sitzung, „WG verlassen“ die Mitgliedschaft.
        const fresh = apiApp();
        const [person] = fresh.household('Admin', 'Zweite');
        const res = await raw(call(fresh, person!, entry.method, urlOf(entry.template, 2)), body);
        expect(res.status, `${entry.op.operationId} ${body.slice(0, 80)}`).toBeLessThan(500);
        expectContract(res);
        if (bodyFields(entry).length > 0 && body !== '')
          expect(res.status).toBeGreaterThanOrEqual(400);
      }
    }
  });

  it('Q-ZU-1: unsinnige IDs im Pfad ergeben 404 NICHT_GEFUNDEN', async () => {
    for (const { method, template, op } of all.filter((e) => e.template.includes('{'))) {
      for (const id of ['abc', '0', '-1', '1.5', '99999999999999999999', '01']) {
        const body = op.requestBody ? { dueDate: '2026-12-26', paused: true } : undefined;
        const test = call(api, admin!, method, urlOf(template, id));
        const only = op.operationId === 'updateTask' ? { paused: true } : { dueDate: '2026-12-26' };
        await log.check(body ? test.send(only) : test, 404, 'NICHT_GEFUNDEN');
      }
    }
  });

  it('AK-A-1f: über der allgemeinen Grenze antwortet jede Operation mit 429', async () => {
    const limited = apiApp({ limits: true });
    for (let i = 0; i < 300; i += 1) await request(limited.app).get('/api/health');
    for (const { method, template } of all) {
      const res = await log.check(
        request(limited.app)[method](urlOf(template)),
        429,
        'ZU_VIELE_VERSUCHE',
      );
      expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    }
  });
}
