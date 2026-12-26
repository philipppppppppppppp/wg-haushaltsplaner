/**
 * Test-App für die Routen aus #10: echte createApp mit echten Routern, echte SQLite-Datenbank,
 * stellbare Uhr. `contractLog` prüft jede Antwort gegen den Vertrag und merkt sich, welche
 * Status und Fehlercodes je Operation wirklich vorkamen.
 */
import request, { type Response, type Test } from 'supertest';
import { createApp, type AppDeps, type MountRoutes } from '../app.js';
import { loadConfig } from '../config.js';
import { migrate, openDatabase } from '../db/database.js';
import { createWgService } from '../features/wg/service.js';
import { createLogger } from '../lib/logger.js';
import { startSession } from '../middleware/sessions.js';
import { contract, expectContract, type Operation } from './contract.js';
import { START } from './fixture.js';

export interface ApiOptions {
  env?: Record<string, string>;
  dbFile?: string;
  mount?: MountRoutes;
  /** Ohne Angabe sind die Versuchsgrenzen aus, damit viele Anfragen möglich sind. */
  limits?: boolean;
}

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

export interface Person {
  id: number;
  token: string;
}

export function apiApp({ env = {}, dbFile = ':memory:', mount, limits }: ApiOptions = {}) {
  const db = openDatabase(dbFile);
  migrate(db);
  const clock = {
    time: new Date(START),
    now: () => new Date(clock.time),
    advance: (minutes: number) => {
      clock.time = new Date(clock.time.getTime() + minutes * 60_000);
    },
  };
  const logs: string[] = [];
  const deps: AppDeps = {
    db,
    config: loadConfig({
      NODE_ENV: 'test',
      CLIENT_DIST: '/gibt-es-nicht',
      RATE_LIMIT_DISABLED: String(!limits),
      ...env,
    }),
    logger: createLogger('error', (line) => logs.push(line)),
    now: clock.now,
  };
  const app = createApp(deps, mount);
  const wg = createWgService(db, clock);

  let users = 0;
  /** Konto ohne teures Hashen, mit fertiger Sitzung wie in der nativen App. */
  function user(name = 'Test'): Person {
    users += 1;
    const id = db
      .prepare('INSERT INTO users (email, display_name) VALUES (?, ?) RETURNING id')
      .pluck()
      .get(`person${users}@wg.local`, name) as number;
    return { id, token: startSession(db, { userId: id, client: 'native' }, clock.now()).token };
  }

  /** Die erste Person gründet die WG und ist Admin, die anderen treten nacheinander bei. */
  function household(...names: string[]): Person[] {
    const people = names.map(user);
    const [founder, ...others] = people;
    const { inviteCode } = wg.create({ userId: founder!.id }, { name: 'WG Testallee' });
    for (const other of others) {
      clock.advance(1);
      wg.join({ userId: other.id }, { code: inviteCode });
    }
    return people;
  }

  return { app, db, clock, logs, user, household };
}

export type Api = ReturnType<typeof apiApp>;

/** Anfrage mit dem Bearer-Token der Person. */
export function call(api: Api, person: Person, method: Method, url: string): Test {
  return request(api.app)[method](url).set('Authorization', `Bearer ${person.token}`);
}

export interface Entry {
  method: Method;
  template: string;
  op: Operation & { security?: object[] };
}

export function operations(tags: readonly string[]): Entry[] {
  return Object.entries(contract.paths).flatMap(([template, methods]) =>
    Object.entries(methods)
      .filter(([, op]) => tags.includes(op.tags[0]!))
      .map(([method, op]) => ({ method: method as Method, template, op })),
  );
}

export const urlOf = (template: string, id: number | string = 1) =>
  template.replaceAll(/\{\w+\}/g, String(id));

interface ErrorSchema {
  properties?: { error?: { properties: { code: { enum: string[] } } } };
}

/** Alle Fehlercodes, die der Vertrag für diese Antwort nennt; bei Erfolg ein leerer Eintrag. */
function codesOf(op: Operation, status: string): string[] {
  const own = op.responses[status]!;
  const response = own.$ref ? contract.components.responses[own.$ref.split('/').pop()!]! : own;
  const schema = response.content?.['application/json'].schema as ErrorSchema | undefined;
  return schema?.properties?.error?.properties.code.enum ?? [''];
}

const codeOf = (res: Response) =>
  (res.body as { error?: { code?: string } } | undefined)?.error?.code ?? '';

export function contractLog(tags: readonly string[]) {
  const seen = new Set<string>();
  const entries = operations(tags);

  function find(res: Response): Entry {
    const { method, path } = (res as unknown as { req: { method: string; path: string } }).req;
    const pathname = path.split('?')[0]!;
    const matches = (e: Entry) =>
      e.method === method.toLowerCase() &&
      new RegExp(`^${e.template.replaceAll(/\{\w+\}/g, '[^/]+')}$`).test(pathname);
    // Feste Pfade (/api/wg/join) gehen Mustern vor.
    return (entries.find((e) => e.template === pathname && matches(e)) ?? entries.find(matches))!;
  }

  return {
    /** Prüft Status, Fehlercode und Body gegen den Vertrag und gibt die Antwort zurück. */
    async check(test: Test, status: number, code = ''): Promise<Response> {
      const res = await test;
      expect([res.status, codeOf(res)], JSON.stringify(res.body)).toEqual([status, code]);
      expectContract(res);
      seen.add(`${find(res).op.operationId} ${res.status} ${code}`);
      return res;
    },
    /** Im Vertrag genannte Status/Codes, die in dieser Testdatei nie vorkamen. */
    missing(): string[] {
      return entries
        .flatMap(({ op }) =>
          Object.keys(op.responses).flatMap((status) =>
            codesOf(op, status).map((code) => `${op.operationId} ${status} ${code}`),
          ),
        )
        .filter((key) => !seen.has(key));
    },
  };
}

export type ContractLog = ReturnType<typeof contractLog>;
