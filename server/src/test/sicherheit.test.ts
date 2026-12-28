/** Befunde aus der Sicherheitsprüfung #23, über die echten Router geprüft. */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { migrate, openDatabase } from '../db/database.js';
import { apiApp, call } from './apiApp.js';

it('Q-SE-4: ein unsichtbarer Titel wird abgewiesen, ein Emoji-Titel angenommen', async () => {
  const api = apiApp();
  const [anna] = api.household('Anna');
  const add = (name: string) => call(api, anna!, 'post', '/api/shopping/items').send({ name });

  const empty = await add('\u200B\u2060');
  expect([empty.status, Object.keys(empty.body.error.fields)]).toEqual([400, ['name']]);
  const emoji = await add('\u202E👩‍🍳');
  expect([emoji.status, emoji.body.name]).toEqual([201, '👩‍🍳']);
});

it('Q-SE-4: eine E-Mail mit unsichtbaren oder Richtungs-Zeichen wird am Feld abgewiesen', async () => {
  const api = apiApp();
  const register = (email: string) =>
    request(api.app)
      .post('/api/auth/register')
      .set('X-WG-Client', 'native')
      .send({ name: 'Eva', email, password: 'ganz-langes-passwort' });

  for (const hidden of ['\u200B', '\u202E', '\u200F', '\u00AD', '\u2066', '\u0000']) {
    const res = await register(`e${hidden}va@example.org`);
    expect([res.status, Object.keys(res.body.error.fields)], JSON.stringify(hidden)).toEqual([
      400,
      ['email'],
    ]);
  }
  expect((await register('eva@example.org')).status).toBe(201);
});

it('Q-SE-4: Daten außerhalb von 2000 bis 2099 werden verständlich abgewiesen', async () => {
  const api = apiApp();
  const [anna] = api.household('Anna');
  const absence = (from: string, to: string) =>
    call(api, anna!, 'post', '/api/absences').send({ from, to });

  for (const day of ['1999-12-31', '2100-01-01', '9999-12-31']) {
    const res = await absence(day, day);
    expect([res.status, res.body.error.fields.from]).toEqual([
      400,
      'Bitte wähle ein Datum zwischen 2000 und 2099.',
    ]);
  }
  expect((await absence('2000-01-01', '2000-01-01')).status).toBe(201);
  expect((await absence('2099-12-31', '2099-12-31')).status).toBe(201);
});

it('Q-SE-4: Gelöschtes steht danach nicht mehr in der Datenbankdatei', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'wg-sec-'));
  const file = path.join(dir, 'wg.db');
  const db = openDatabase(file);
  migrate(db);
  const marker = 'Zitronenfalter';
  db.prepare("INSERT INTO users (email, display_name) VALUES ('weg@wg.local', ?)").run(marker);
  db.pragma('wal_checkpoint(TRUNCATE)');
  expect(readFileSync(file).includes(marker)).toBe(true);
  db.prepare('DELETE FROM users').run();
  db.close();
  expect(readFileSync(file).includes(marker)).toBe(false);
  rmSync(dir, { recursive: true, force: true });
});

it.each([
  ['post', '/api/auth/logout', undefined],
  ['post', '/api/auth/logout-all', undefined],
  ['delete', '/api/account', { confirm: 'LÖSCHEN' }],
] as const)('AK-A-3b: %s %s leert auch das __Host-Cookie der Produktion', async (method, url, body) => {
  const api = apiApp({ env: { COOKIE_SECURE: 'true' } });
  const person = api.user();
  const agent = request(api.app);
  const res = await agent[method](url)
    .set('X-WG-Client', 'web')
    .set('Cookie', `__Host-wg_session=${person.token}`)
    .send(body);
  expect(res.status).toBe(204);
  const [cookie] = res.headers['set-cookie'] as unknown as string[];
  expect(cookie).toMatch(/^__Host-wg_session=;/);
  expect(cookie).toContain('Path=/;');
  expect(cookie).toContain('Expires=Thu, 01 Jan 1970');
  expect(cookie).toContain('Secure');
  expect(cookie).not.toContain('Domain=');
});
