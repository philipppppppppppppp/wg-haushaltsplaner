/** Türsteher über HTTP: Cookie, Bearer, CSRF, CORS, Header, Logs. */
import request from 'supertest';
import { expectContract } from '../test/contract.js';
import { authApp, bearer, cookieOf, PASSWORD, registerNative, web } from '../test/authApp.js';
import { createWgService } from '../features/wg/service.js';

const lea = { name: 'Lea', email: 'lea@example.org', password: PASSWORD };
const login = { email: lea.email, password: PASSWORD };

async function browser(env: Record<string, string> = {}) {
  const t = authApp({ env });
  const res = await web(t.app).post('/api/auth/register').send(lea);
  return { ...t, res, cookie: cookieOf(res) };
}

const me = (app: ReturnType<typeof authApp>['app'], cookie: string) =>
  request(app).get('/api/auth/me').set('Cookie', cookie);

// scrypt braucht je Aufruf bewusst Zeit.
describe('Cookie und Token', { timeout: 30_000 }, () => {
  it('AK-A-1a: Browser bekommt ein HttpOnly-Cookie und kein Token im JSON', async () => {
    const { res, app, cookie } = await browser();
    expect(res.status).toBe(201);
    expectContract(res);
    expect(res.body).not.toHaveProperty('token');
    expect(res.body).not.toHaveProperty('expiresAt');
    const header = String(res.headers['set-cookie']);
    expect(header).toMatch(/^wg_session=[\w-]{43}; Max-Age=2592000; Path=\/;/);
    expect(header).toContain('HttpOnly');
    expect(header).toContain('SameSite=Lax');
    expect(header).not.toMatch(/Secure|Domain/);
    const profile = await me(app, cookie);
    expect(profile.status).toBe(200);
    expectContract(profile);
  });

  it('AK-A-1a: in Produktion heißt das Cookie __Host-wg_session und ist Secure', async () => {
    const { res, app, cookie } = await browser({ NODE_ENV: 'production' });
    expect(String(res.headers['set-cookie'])).toMatch(/^__Host-wg_session=.*Secure/);
    expect((await me(app, cookie)).status).toBe(200);
  });

  it('AK-A-1d: die native App bekommt Token und Ablauf im JSON, kein Cookie', async () => {
    const t = await browser();
    const res = await request(t.app).post('/api/auth/login').set('X-WG-Client', 'native').send(login);
    expectContract(res);
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(res.body.token).toHaveLength(43);
    expect(res.body.expiresAt).toBe('2027-01-25T12:00:00.000Z');
    const profile = await request(t.app)
      .get('/api/auth/me')
      .set('Authorization', bearer(res.body.token));
    expect(profile.status).toBe(200);
  });

  it('AK-A-3a: die Sitzung überlebt den Neustart und verlängert sich, höchstens 180 Tage', async () => {
    const t = await browser();
    t.clock.advanceDays(0.5);
    expect((await me(t.app, t.cookie)).headers['set-cookie']).toBeUndefined();
    for (let used = 0; used < 7; used += 1) {
      t.clock.advanceDays(25);
      const res = await me(t.app, t.cookie);
      expect(res.status).toBe(200);
      expect(cookieOf(res)).toBe(t.cookie);
    }
    const expires = t.db.prepare('SELECT expires_at FROM sessions').pluck().get();
    expect(expires).toBe('2027-06-24T12:00:00.000Z');
    t.clock.advanceDays(5);
    expect((await me(t.app, t.cookie)).status).toBe(401);
  });

  it('AK-A-3b: nach dem Abmelden ist das alte Cookie wertlos und wird geleert', async () => {
    const t = await browser();
    const out = await web(t.app).post('/api/auth/logout').set('Cookie', t.cookie);
    expect(out.status).toBe(204);
    expect(String(out.headers['set-cookie'])).toContain('wg_session=;');
    expect((await me(t.app, t.cookie)).status).toBe(401);
    expect((await web(t.app).post('/api/auth/logout')).status).toBe(204);
  });

  it('AK-A-3b: überall abmelden beendet Cookie- und Token-Sitzungen', async () => {
    const t = await browser();
    const phone = await request(t.app)
      .post('/api/auth/login')
      .set('X-WG-Client', 'native')
      .send(login);
    const out = await web(t.app).post('/api/auth/logout-all').set('Cookie', t.cookie);
    expect(out.status).toBe(204);
    const after = await request(t.app)
      .get('/api/auth/me')
      .set('Authorization', bearer(phone.body.token));
    expect(after.status).toBe(401);
    expect((await me(t.app, t.cookie)).status).toBe(401);
  });

  it('AK-A-3c: ohne, mit abgelaufener oder manipulierter Sitzung 401', async () => {
    const t = await browser();
    const token = t.cookie.split('=')[1]!;
    const manipulated = `${token.slice(0, -1)}${token.endsWith('A') ? 'B' : 'A'}`;
    const attempts = [
      request(t.app).get('/api/auth/me'),
      me(t.app, 'wg_session=erfunden'),
      me(t.app, `wg_session=${manipulated}`),
      me(t.app, 'wg_session=j%3A%7B%7D'),
      // Ein ungültiger Authorization-Header fällt nicht auf das gültige Cookie zurück.
      me(t.app, t.cookie).set('Authorization', 'Bearer falsch'),
      me(t.app, t.cookie).set('Authorization', 'Basic YWJj'),
    ];
    for (const res of await Promise.all(attempts)) {
      expect([res.status, res.body.error.code]).toEqual([401, 'NICHT_ANGEMELDET']);
      expectContract(res);
    }
    t.clock.advanceDays(30);
    expect((await me(t.app, t.cookie)).status).toBe(401);
  });

  it('AK-A-7a, AK-A-7d: Passwort ändern beendet alle anderen Sitzungen', async () => {
    const t = await browser();
    const phone = await request(t.app)
      .post('/api/auth/login')
      .set('X-WG-Client', 'native')
      .send(login);
    const res = await web(t.app)
      .put('/api/auth/password')
      .set('Cookie', t.cookie)
      .send({ currentPassword: PASSWORD, newPassword: 'ganz-neu-und-lang' });
    expect(res.status).toBe(204);
    expect((await me(t.app, t.cookie)).status).toBe(200);
    const other = await request(t.app)
      .get('/api/auth/me')
      .set('Authorization', bearer(phone.body.token));
    expect(other.status).toBe(401);
  });
});

describe('WG-Pflicht und Admin', () => {
  it('AK-A-4f, AK-A-5d: 409 ohne WG, 403 ohne Adminrecht, Entfernen wirkt sofort', async () => {
    const t = authApp();
    const anna = await registerNative(t.app, 'anna@example.org', 'Anna');
    const ben = await registerNative(t.app, 'ben@example.org', 'Ben');
    const wg = createWgService(t.db, t.clock);
    const get = (token: string) =>
      request(t.app).get('/api/wg').set('Authorization', bearer(token));

    const without = await get(anna.token);
    expect([without.status, without.body.error.code]).toEqual([409, 'KEINE_WG']);

    const home = wg.create({ userId: anna.user.id }, { name: 'WG Ahornweg' });
    wg.join({ userId: ben.user.id }, { code: home.inviteCode });
    expect((await get(ben.token)).status).toBe(200);
    const member = await request(t.app)
      .post('/api/wg/code')
      .set('Authorization', bearer(ben.token));
    expect([member.status, member.body.error.code]).toEqual([403, 'NUR_ADMIN']);
    const admin = await request(t.app)
      .post('/api/wg/code')
      .set('Authorization', bearer(anna.token));
    expect(admin.status).toBe(200);

    wg.removeMember({ userId: anna.user.id, wgId: home.id, role: 'admin' }, { userId: ben.user.id });
    expect((await get(ben.token)).status).toBe(409);
  });

  it('AK-A-3c: fehlt requireAuth oder requireWg, gibt der Handler nichts heraus', async () => {
    const res = await request(authApp().app).get('/api/vergessen');
    expect(res.status).toBe(500);
  });
});

describe('CSRF', () => {
  const rename = (t: Awaited<ReturnType<typeof browser>>) =>
    request(t.app).patch('/api/auth/me').set('Cookie', t.cookie).send({ name: 'Neu' });
  const name = (t: Awaited<ReturnType<typeof browser>>) =>
    t.db.prepare('SELECT display_name FROM users').pluck().get();

  it('AK-A-3d: Cookie ohne X-WG-Client wird abgelehnt und nichts geändert', async () => {
    const t = await browser();
    for (const res of [await rename(t), await rename(t).set('X-WG-Client', 'sonstwas')]) {
      expect([res.status, res.body.error.code]).toEqual([403, 'CSRF']);
      expectContract(res);
    }
    expect(name(t)).toBe('Lea');
    expect((await request(t.app).post('/api/auth/register').send(lea)).status).toBe(403);
    expect((await request(t.app).post('/API/auth/login').send(login)).status).toBe(403);
    const basic = request(t.app).post('/api/auth/login').set('Authorization', 'Basic YWJj');
    expect((await basic.send(login)).status).toBe(403);
  });

  it.each(['https://boese.example', 'capacitor://localhost', 'https://localhost', 'null'])(
    'AK-A-3d: Cookie mit fremdem Origin %s wird abgelehnt',
    async (origin) => {
      const t = await browser();
      const res = await rename(t).set('X-WG-Client', 'web').set('Origin', origin);
      expect(res.status).toBe(403);
      expect(name(t)).toBe('Lea');
    },
  );

  it.each([
    ['http://wg.example', {}],
    ['http://localhost:5173', {}],
    ['https://app.example', { CORS_ORIGINS: 'https://app.example' }],
  ])('AK-A-3d: eigener oder freigegebener Origin %s darf ändern', async (origin, env) => {
    const t = await browser(env);
    const res = await rename(t)
      .set('Host', 'wg.example')
      .set('X-WG-Client', 'web')
      .set('Origin', origin);
    expect(res.status).toBe(200);
  });

  it('AK-A-3d: mit Bearer ist kein Extra-Header nötig', async () => {
    const t = authApp();
    const { token } = await registerNative(t.app, 'n@example.org');
    const res = await request(t.app)
      .patch('/api/auth/me')
      .set('Authorization', bearer(token))
      .set('Origin', 'capacitor://localhost')
      .send({ name: 'Neu' });
    expect(res.status).toBe(200);
    expectContract(res);
  });
});

describe('CORS', () => {
  const preflight = (origin: string) =>
    request(authApp().app)
      .options('/api/auth/login')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'POST');

  it.each(['capacitor://localhost', 'https://localhost', 'http://localhost:5173'])(
    'AK-A-3d: erlaubt %s ohne Cookies',
    async (origin) => {
      const res = await preflight(origin);
      expect(res.status).toBe(204);
      expect(res.headers['access-control-allow-origin']).toBe(origin);
      expect(res.headers['access-control-allow-headers']).toBe(
        'Authorization, Content-Type, X-WG-Client',
      );
      expect(res.headers['access-control-allow-methods']).toBe('GET, POST, PUT, PATCH, DELETE');
      expect(res.headers['access-control-max-age']).toBe('600');
      expect(res.headers).not.toHaveProperty('access-control-allow-credentials');
      expect(res.headers.vary).toContain('Origin');
    },
  );

  it('AK-A-3d: fremde Seiten bekommen keine Freigabe', async () => {
    const res = await preflight('https://boese.example');
    expect(res.headers).not.toHaveProperty('access-control-allow-origin');
  });

  it('AK-A-1f: die App darf Fehler und Retry-After lesen', async () => {
    const res = await request(authApp().app)
      .get('/api/auth/me')
      .set('Origin', 'capacitor://localhost');
    expect(res.headers['access-control-allow-origin']).toBe('capacitor://localhost');
    expect(res.headers['access-control-expose-headers']).toBe('Retry-After');
  });
});

describe('Sicherheits-Header', () => {
  const headers = async (env: Record<string, string> = {}) =>
    (await request(authApp({ env }).app).get('/api/auth/providers')).headers;

  it('AK-A-3d: setzt genau die Werte aus dem Konzept', async () => {
    const h = await headers();
    expect(h['content-security-policy']).toBe(
      "default-src 'self';script-src 'self';style-src 'self' 'unsafe-inline';img-src 'self' data:;" +
        "font-src 'self';connect-src 'self';object-src 'none';base-uri 'self';form-action 'self';" +
        "frame-ancestors 'none'",
    );
    expect(h['strict-transport-security']).toBe('max-age=31536000; includeSubDomains');
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['referrer-policy']).toBe('no-referrer');
    expect(h['cross-origin-opener-policy']).toBe('same-origin');
    expect(h['cache-control']).toBe('no-store');
    expect(h).not.toHaveProperty('x-powered-by');
  });

  it('AK-A-2a: öffnet die CSP nur für eingerichtete Anbieter', async () => {
    const google = await headers({ GOOGLE_CLIENT_IDS: 'g' });
    expect(google['content-security-policy']).toContain(
      "script-src 'self' https://accounts.google.com/gsi/client",
    );
    expect(google['content-security-policy']).toContain(
      'frame-src https://accounts.google.com/gsi/',
    );
    expect(google['content-security-policy']).not.toContain('apple');
    expect(google['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(google['cross-origin-opener-policy']).toBe('same-origin-allow-popups');
    const apple = await headers({ APPLE_CLIENT_IDS: 'a' });
    expect(apple['content-security-policy']).toContain('https://appleid.cdn-apple.com');
    expect(apple['content-security-policy']).not.toContain('google');
    expect(apple['referrer-policy']).toBe('no-referrer');
  });
});

describe('Logs', () => {
  it('AK-A-1e: weder Passwort noch Token noch E-Mail landen im Log', async () => {
    const t = await browser();
    const token = t.cookie.split('=')[1]!;
    await web(t.app).post('/api/auth/login').send({ email: lea.email, password: 'falsch-geraten' });
    await web(t.app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send(`{"password":"${PASSWORD}`);
    const boom = await web(t.app).post('/api/boom').set('Cookie', t.cookie).send(login);
    expect(boom.status).toBe(500);
    const log = t.logs.join('');
    expect(log).toContain('unerwarteter Fehler');
    for (const secret of [PASSWORD, 'falsch-geraten', token, lea.email]) {
      expect(log).not.toContain(secret);
    }
  });
});
