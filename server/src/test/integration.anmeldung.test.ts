/** Integrationstest #9 über HTTP mit echter SQLite-Datei: Anmeldung zusammen mit WG (#8). */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createWgService } from '../features/wg/service.js';
import { authApp, bearer, cookieOf, PASSWORD, web } from './authApp.js';
import { expectContract } from './contract.js';

let dir: string;
beforeAll(() => (dir = mkdtempSync(path.join(tmpdir(), 'wg-auth-'))));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const name = 'AK-A-1a, AK-A-3a, AK-A-7a: registrieren, WG, geschützte Route, Passwort, abmelden';

it(name, { timeout: 30_000 }, async () => {
  const dbFile = path.join(dir, 'wg.db');
  const first = authApp({ dbFile });
  const registered = await web(first.app)
    .post('/api/auth/register')
    .send({ name: 'Lea', email: 'lea@example.org', password: PASSWORD });
  expectContract(registered);
  const cookie = cookieOf(registered);
  const get = (app: typeof first.app, url: string) =>
    request(app).get(url).set('Cookie', cookie);
  expect((await get(first.app, '/api/wg')).status).toBe(409);
  const userId = (registered.body as { user: { id: number } }).user.id;
  createWgService(first.db, first.clock).create({ userId }, { name: 'WG Ulmenweg' });
  first.db.close();

  // Neustart des Servers auf derselben Datei: Die Sitzung gilt weiter.
  const { app, db } = authApp({ dbFile });
  const wg = await get(app, '/api/wg');
  expect(wg.status).toBe(200);
  expectContract(wg);

  const phone = await request(app)
    .post('/api/auth/login')
    .set('X-WG-Client', 'native')
    .send({ email: 'lea@example.org', password: PASSWORD });
  const fromPhone = () =>
    request(app).get('/api/wg').set('Authorization', bearer(phone.body.token));
  expect((await fromPhone()).status).toBe(200);

  const changed = await web(app)
    .put('/api/auth/password')
    .set('Cookie', cookie)
    .send({ currentPassword: PASSWORD, newPassword: 'ganz-neu-und-lang' });
  expect(changed.status).toBe(204);
  expect((await fromPhone()).status).toBe(401);
  expect((await get(app, '/api/wg')).status).toBe(200);

  const out = await web(app).post('/api/auth/logout-all').set('Cookie', cookie);
  expect(out.status).toBe(204);
  expect((await get(app, '/api/wg')).status).toBe(401);
  db.close();
});
