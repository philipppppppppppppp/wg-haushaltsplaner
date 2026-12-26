/** HTTP-Tests für /api/auth/* (US-A-1 bis US-A-3, US-A-7). */
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { Router } from 'express';
import request from 'supertest';
import { apiApp, call, contractLog, type Api, type ApiOptions } from '../../test/apiApp.js';
import { cookieOf } from '../../test/authApp.js';
import { contract } from '../../test/contract.js';
import { START } from '../../test/fixture.js';
import { genericCases } from '../../test/generic.js';
import { authRouter } from './routes.js';
import type { AuthDeps } from './service.js';

const log = contractLog(['auth']);
const PASSWORD = 'ein-gutes-langes-passwort';

const api = apiApp();
const browser = (app: Api, url: string) => request(app.app).post(url).set('X-WG-Client', 'web');
const phone = (app: Api, url: string) => request(app.app).post(url).set('X-WG-Client', 'native');
const lea = { name: ' Lea ', email: ' Lea.Müller@Example.org ', password: PASSWORD };

genericCases(log, ['auth']);

// Zeitlimit 30 s bei Tests mit mehreren Anmeldungen: Jede rechnet absichtlich rund 0,35 s scrypt.
it('AK-A-1a, AK-A-1c, AK-A-3a: Browser bekommt ein Cookie, die App das Token', { timeout: 30_000 }, async () => {
  const web = await log.check(browser(api, '/api/auth/register').send(lea), 201);
  expect(web.body).not.toHaveProperty('token');
  expect(web.body.user).toMatchObject({ name: 'Lea', email: 'lea.müller@example.org' });
  expect(web.headers['set-cookie']?.[0]).toContain('HttpOnly');
  await log.check(phone(api, '/api/auth/register').send(lea), 409, 'EMAIL_VERGEBEN');

  const login = { email: 'LEA.MÜLLER@example.org', password: PASSWORD };
  const native = await log.check(phone(api, '/api/auth/login').send(login), 200);
  expect(native.body.token).toHaveLength(43);
  expect(native.body.expiresAt).toBeDefined();
  expect(native.headers['set-cookie']).toBeUndefined();

  const cookie = cookieOf(web);
  const me = await log.check(request(api.app).get('/api/auth/me').set('Cookie', cookie), 200);
  expect(me.body.wg).toBeNull();
});

it('AK-A-1b: ungültige Eingaben melden jedes Feld, kein Konto', async () => {
  const count = () => api.db.prepare('SELECT count(*) FROM users').pluck().get();
  const before = count();
  const bad = { name: ' ', email: 'keine-adresse', password: 'kurz' };
  const res = await log.check(
    browser(api, '/api/auth/register').send(bad),
    400,
    'UNGUELTIGE_EINGABE',
  );
  expect(Object.keys(res.body.error.fields).sort()).toEqual(['email', 'name', 'password']);
  const common = { ...lea, email: 'neu@example.org', password: 'passwort123' };
  const rejected = await log.check(
    browser(api, '/api/auth/register').send(common),
    400,
    'UNGUELTIGE_EINGABE',
  );
  expect(rejected.body.error.fields).toHaveProperty('password');
  const long = { email: `${'x'.repeat(250)}@a.de`, password: 'x'.repeat(129) };
  await log.check(browser(api, '/api/auth/login').send(long), 400, 'UNGUELTIGE_EINGABE');
  expect(count()).toBe(before);
});

// Zehn Fehlversuche bis zur Grenze, also zehnmal scrypt: auf dem CI-Rechner über 5 s.
it('AK-A-1d, AK-A-1e, AK-A-1f: falsches Passwort 401, nach zu vielen Versuchen 429', { timeout: 30_000 }, async () => {
  const limited = apiApp({ limits: true });
  const login = () =>
    browser(limited, '/api/auth/login').send({ email: 'x@example.org', password: 'falsch' });
  for (let i = 0; i < 10; i += 1) await log.check(login(), 401, 'ANMELDUNG_FEHLGESCHLAGEN');
  await log.check(login(), 429, 'ZU_VIELE_VERSUCHE');
});

it('Q-ZU-1: rund 100 kB als E-Mail werden bei Anmelden und Registrieren sofort abgelehnt', async () => {
  // Ohne Abbruch bei der Länge und mit dem früheren Muster rechnete der Server hier Sekunden.
  const email = `a@${'.'.repeat(100_000)}@`;
  for (const [url, body] of [
    ['/api/auth/login', { email, password: PASSWORD }],
    ['/api/auth/register', { ...lea, email }],
  ] as const) {
    const started = performance.now();
    const res = await log.check(browser(api, url).send(body), 400, 'UNGUELTIGE_EINGABE');
    expect(performance.now() - started).toBeLessThan(1000);
    expect(res.body.error.fields).toHaveProperty('email');
  }
});

it('Q-ZU-1: das E-Mail-Muster des Vertrags läuft auch ohne Längengrenze linear', () => {
  const { pattern } = contract.components.schemas.Email as { pattern: string };
  const started = performance.now();
  for (const tail of ['.'.repeat(100_000), 'a.'.repeat(50_000)]) {
    expect(new RegExp(pattern, 'u').test(`a@${tail}@`)).toBe(false);
  }
  expect(performance.now() - started).toBeLessThan(500);
  expect(new RegExp(pattern, 'u').test('lea.müller@mail.bücher.example')).toBe(true);
});

it('Q-ZU-1: viele kombinierende Zeichen halten die Versuchsgrenze nicht auf', async () => {
  // NFC sortiert solche Zeichen quadratisch: ungekürzt rechnet der Server hier über 1 s.
  const email = `a${'\u0301'.repeat(24_000)}${'\u0316'.repeat(24_000)}@example.org`;
  const limited = apiApp({ limits: true });
  const started = performance.now();
  const res = browser(limited, '/api/auth/login').send({ email, password: PASSWORD });
  await log.check(res, 400, 'UNGUELTIGE_EINGABE');
  expect(performance.now() - started).toBeLessThan(500);
});

it('AK-A-1f: auch die Anmeldung mit Apple und Google ist begrenzt', async () => {
  const limited = apiApp({ limits: true });
  const input = { provider: 'google', idToken: 'a.b.c', nonce: 'n'.repeat(43) };
  const attempt = () => browser(limited, '/api/auth/social').send(input);
  for (let i = 0; i < 30; i += 1) await log.check(attempt(), 404, 'ANBIETER_NICHT_AKTIV');
  await log.check(attempt(), 429, 'ZU_VIELE_VERSUCHE');
});

it('AK-A-2a: ohne Client-IDs sind Apple und Google aus', async () => {
  const off = await log.check(request(api.app).get('/api/auth/providers'), 200);
  expect(off.body).toEqual({ google: null, apple: null });
  await log.check(browser(api, '/api/auth/nonce'), 200);
  const input = { provider: 'google', idToken: 'a.b.c', nonce: 'n'.repeat(43) };
  await log.check(browser(api, '/api/auth/social').send(input), 404, 'ANBIETER_NICHT_AKTIV');
  const wrong = { ...input, provider: 'github' };
  await log.check(browser(api, '/api/auth/social').send(wrong), 400, 'UNGUELTIGE_EINGABE');
});

/** App mit eingeschaltetem Google und eigenen Testschlüsseln, ohne Netz. */
async function withGoogle() {
  const pair = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'test', alg: 'RS256' };
  const down = () => Promise.reject(new Error('Netz weg'));
  const build = (keys: NonNullable<AuthDeps['keys']>) => {
    const options: ApiOptions = {
      env: { GOOGLE_CLIENT_IDS: 'web.google' },
      mount: (router, guards, deps) => {
        const auth = Router().use(authRouter(deps, guards, keys));
        router.use('/auth', auth);
      },
    };
    return apiApp(options);
  };
  const sign = (nonce: string, email: string, sub: string) =>
    new SignJWT({ nonce, email, email_verified: true, name: 'Kim', sub })
      .setProtectedHeader({ alg: 'RS256', kid: 'test' })
      .setIssuer('https://accounts.google.com')
      .setAudience('web.google')
      .setIssuedAt(Date.parse(START) / 1000)
      .setExpirationTime(Date.parse(START) / 1000 + 600)
      .sign(pair.privateKey);
  return {
    ok: build({ google: createLocalJWKSet({ keys: [jwk] }) }),
    broken: build({ google: down }),
    sign,
  };
}

it('AK-A-2b, AK-A-2c, AK-A-2d: mit Google anmelden, Fehlerfälle', async () => {
  const { ok, broken, sign } = await withGoogle();
  async function social(app: Api, email: string, sub: string, client = browser) {
    const { nonce } = (await browser(app, '/api/auth/nonce')).body as { nonce: string };
    const idToken = await sign(nonce, email, sub);
    return client(app, '/api/auth/social').send({ provider: 'google', idToken, nonce });
  }
  const first = await log.check(wrap(social(ok, 'kim@example.org', 'sub-1')), 200);
  expect([first.body.isNew, first.body.token]).toEqual([true, undefined]);
  const again = await log.check(wrap(social(ok, 'kim@example.org', 'sub-1', phone)), 200);
  expect([again.body.isNew, typeof again.body.token]).toEqual([false, 'string']);
  await log.check(wrap(social(ok, 'kim@example.org', 'sub-2')), 409, 'KONTO_VORHANDEN');
  const forged = { provider: 'google', idToken: 'a.b.c', nonce: 'n'.repeat(43) };
  await log.check(browser(ok, '/api/auth/social').send(forged), 401, 'TOKEN_UNGUELTIG');
  await log.check(
    wrap(social(broken, 'kim@example.org', 'sub-1')),
    503,
    'ANBIETER_NICHT_ERREICHBAR',
  );
});

/** `log.check` erwartet eine supertest-Anfrage; hier liegt schon die Antwort vor. */
const wrap = (response: Promise<unknown>) => response as unknown as ReturnType<typeof browser>;

it('AK-A-2b, AK-A-3b, AK-M-3c: Name ändern und abmelden', async () => {
  const person = api.user('Max');
  const patch = (body: object) => call(api, person, 'patch', '/api/auth/me').send(body);
  const changed = await log.check(patch({ name: '  Maxi ' }), 200);
  expect(changed.body.user.name).toBe('Maxi');
  await log.check(patch({ name: 'x'.repeat(31) }), 400, 'UNGUELTIGE_EINGABE');
  await log.check(call(api, person, 'post', '/api/auth/logout'), 204);
  await log.check(call(api, person, 'get', '/api/auth/me'), 401, 'NICHT_ANGEMELDET');
  const out = await log.check(browser(api, '/api/auth/logout'), 204);
  expect(out.headers['set-cookie']?.[0]).toContain('Expires=Thu, 01 Jan 1970');
  await log.check(call(api, api.user(), 'post', '/api/auth/logout-all'), 204);
});

it('AK-A-7a bis AK-A-7e: Passwort ändern', { timeout: 30_000 }, async () => {
  const fresh = apiApp();
  const register = { name: 'Nia', email: 'nia@example.org', password: PASSWORD };
  const web = await browser(fresh, '/api/auth/register').send(register);
  const cookie = cookieOf(web);
  const other = await phone(fresh, '/api/auth/login').send({
    email: register.email,
    password: PASSWORD,
  });
  const put = (body: object) =>
    request(fresh.app)
      .put('/api/auth/password')
      .set('X-WG-Client', 'web')
      .set('Cookie', cookie)
      .send(body);
  const next = 'noch-ein-langes-passwort';
  const wrong = await log.check(
    put({ currentPassword: 'falsch', newPassword: next }),
    403,
    'PASSWORT_FALSCH',
  );
  expect(wrong.body.error.fields).toHaveProperty('currentPassword');
  for (const newPassword of ['kurz', 'passwort123', 'x'.repeat(129)]) {
    const res = await log.check(
      put({ currentPassword: PASSWORD, newPassword }),
      400,
      'UNGUELTIGE_EINGABE',
    );
    expect(res.body.error.fields).toHaveProperty('newPassword');
  }
  await log.check(put({ currentPassword: PASSWORD, newPassword: next }), 204);
  const me = () => request(fresh.app).get('/api/auth/me');
  await log.check(me().set('Cookie', cookie), 200);
  await log.check(me().set('Authorization', `Bearer ${other.body.token}`), 401, 'NICHT_ANGEMELDET');

  const social = fresh.user();
  const body = { currentPassword: PASSWORD, newPassword: next };
  await log.check(
    call(fresh, social, 'put', '/api/auth/password').send(body),
    409,
    'KEIN_PASSWORT',
  );
});

it('AK-A-7b: zu viele falsche alte Passwörter ergeben 429', { timeout: 30_000 }, async () => {
  const limited = apiApp({ limits: true });
  const register = { name: 'Ole', email: 'ole@example.org', password: PASSWORD };
  const { token } = (await phone(limited, '/api/auth/register').send(register)).body as {
    token: string;
  };
  const attempt = () =>
    call(limited, { id: 0, token }, 'put', '/api/auth/password').send({
      currentPassword: 'falsch',
      newPassword: 'noch-ein-langes-passwort',
    });
  for (let i = 0; i < 5; i += 1) await log.check(attempt(), 403, 'PASSWORT_FALSCH');
  await log.check(attempt(), 429, 'ZU_VIELE_VERSUCHE');
});

it('Q-KO-1: jeder im Vertrag genannte Status und Fehlercode kam vor', () => {
  expect(log.missing()).toEqual([]);
});
