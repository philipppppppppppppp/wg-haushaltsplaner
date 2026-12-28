/** HTTP-Tests für /api/account/export und DELETE /api/account (US-D-1, US-D-2). */
import request from 'supertest';
import { hashPassword } from '../../lib/password.js';
import { apiApp, call, contractLog, type Api, type Person } from '../../test/apiApp.js';
import { cookieOf } from '../../test/authApp.js';
import { TODAY } from '../../test/fixture.js';
import { genericCases } from '../../test/generic.js';

const log = contractLog(['datenschutz']);
const PASSWORD = 'ein-gutes-langes-passwort';
const hash = await hashPassword(PASSWORD);

/** WG mit zwei Passwort-Konten; die E-Mails sind `person1@wg.local` und `person2@wg.local`. */
function home(limits = false) {
  const api = apiApp({ limits });
  const [anna, ben] = api.household('Anna', 'Ben') as [Person, Person];
  api.db.prepare('UPDATE users SET password_hash = ?').run(hash);
  return { api, anna, ben };
}

const remove = (api: Api, who: Person, body?: object) =>
  call(api, who, 'delete', '/api/account').send(body);
const exported = (api: Api, who: Person) => call(api, who, 'get', '/api/account/export');
const me = (api: Api, who: Person) => call(api, who, 'get', '/api/auth/me');

/** Alles, was eine Kontolöschung anfassen würde. */
const snapshot = ({ db }: Api) =>
  ['users', 'memberships', 'sessions', 'tasks', 'absences'].map((table) =>
    db.prepare(`SELECT * FROM ${table} ORDER BY 1`).all(),
  );

genericCases(log, ['datenschutz']);

it('AK-D-1a, AK-D-1b: die Auskunft enthält die eigenen Daten, nichts Geheimes', async () => {
  const { api, anna, ben } = home();
  const day = { from: TODAY, to: TODAY };
  await call(api, anna, 'post', '/api/absences').send(day);
  await call(api, ben, 'post', '/api/absences').send(day);
  const res = await log.check(exported(api, anna), 200);
  expect(res.body).toMatchObject({
    account: { name: 'Anna', email: 'person1@wg.local', signInMethods: ['password'] },
    wg: { name: 'WG Testallee' },
  });
  expect(res.body.absences).toHaveLength(1);
  expect(res.text).not.toContain('person2@wg.local');
  expect(res.text).not.toContain('scrypt$');
  expect(res.text).not.toContain(anna.token);
});

it('AK-D-1a: die Auskunft geht auch ohne WG', async () => {
  const api = apiApp();
  const res = await log.check(exported(api, api.user('Solo')), 200);
  expect(res.body).toMatchObject({ wg: null, account: { role: null }, tasks: [] });
});

it('AK-D-2a: fehlende oder falsch geformte Bestätigung ist 400, nichts ändert sich', async () => {
  const { api, anna } = home();
  const before = snapshot(api);
  for (const body of [undefined, {}, { password: '' }, { confirm: 'LÖSCHEN' }]) {
    await log.check(remove(api, anna, body), 400, 'BESTAETIGUNG_FEHLT');
  }
  const wrongShape: [string, object][] = [
    ['password', { password: 5 }],
    ['password', { password: 'x'.repeat(129) }],
    ['confirm', { confirm: true }],
    ['confirm', { password: PASSWORD, confirm: 'LÖSCHEN' }],
    ['userId', { password: PASSWORD, userId: 2 }],
  ];
  for (const [field, body] of wrongShape) {
    const res = await log.check(remove(api, anna, body), 400, 'UNGUELTIGE_EINGABE');
    expect(Object.keys(res.body.error.fields)).toEqual([field]);
  }
  expect(snapshot(api)).toEqual(before);
});

it('AK-D-2a: falsches Passwort ist 403 am Feld und ändert nichts', async () => {
  const { api, anna } = home();
  const before = snapshot(api);
  const res = await log.check(
    remove(api, anna, { password: 'ganz-falsch' }),
    403,
    'PASSWORT_FALSCH',
  );
  expect(Object.keys(res.body.error.fields)).toEqual(['password']);
  expect(snapshot(api)).toEqual(before);
  await log.check(exported(api, anna), 200);
});

// Fünfmal scrypt, auf dem CI-Rechner über 5 s.
it(
  'AK-D-2a: nach 5 falschen Passwörtern 429, auch mit richtigem, je Konto',
  { timeout: 30_000 },
  async () => {
    const { api, anna, ben } = home(true);
    for (let i = 0; i < 5; i += 1) {
      await log.check(remove(api, anna, { password: 'ganz-falsch' }), 403, 'PASSWORT_FALSCH');
    }
    const blocked = await log.check(
      remove(api, anna, { password: PASSWORD }),
      429,
      'ZU_VIELE_VERSUCHE',
    );
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    await log.check(exported(api, anna), 200);
    await log.check(remove(api, ben, { password: PASSWORD }), 204);
  },
);

// Anmelden, Löschen und Anmelden rechnen scrypt.
it(
  'AK-D-2a, AK-D-2d: nach dem Löschen sind Cookie, Token und Anmeldung wertlos',
  { timeout: 30_000 },
  async () => {
    const { api, anna, ben } = home();
    const login = () =>
      request(api.app)
        .post('/api/auth/login')
        .set('X-WG-Client', 'web')
        .send({ email: 'person1@wg.local', password: PASSWORD });
    const cookie = cookieOf(await login());
    const res = await log.check(
      request(api.app)
        .delete('/api/account')
        .set('X-WG-Client', 'web')
        .set('Cookie', cookie)
        .send({ password: PASSWORD }),
      204,
    );
    expect(res.headers['set-cookie']).toEqual([expect.stringMatching(/^wg_session=;.*1970/)]);
    const old = await request(api.app).get('/api/auth/me').set('Cookie', cookie);
    expect([old.status, (await me(api, anna)).status]).toEqual([401, 401]);
    expect((await login()).status).toBe(401);
    expect((await me(api, ben)).status).toBe(200);
  },
);

it('AK-D-2b: ohne Passwort-Konto bestätigt LÖSCHEN, sonst 400', async () => {
  const api = apiApp();
  const solo = api.user('Solo');
  for (const body of [{}, { confirm: 'löschen' }, { password: PASSWORD }]) {
    await log.check(remove(api, solo, body), 400, 'BESTAETIGUNG_FEHLT');
  }
  await log.check(remove(api, solo, { confirm: 'LÖSCHEN' }), 204);
  await log.check(exported(api, solo), 401, 'NICHT_ANGEMELDET');
});

it('Q-KO-1: jeder im Vertrag genannte Status und Fehlercode kam vor', () => {
  expect(log.missing()).toEqual([]);
});
