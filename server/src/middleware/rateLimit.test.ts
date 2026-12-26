import request from 'supertest';
import { loadConfig } from '../config.js';
import { expectContract } from '../test/contract.js';
import { authApp, bearer, PASSWORD, registerNative, web, type TestApp } from '../test/authApp.js';

/** Hinter einem Proxy, damit jede Anfrage eine eigene Adresse haben kann. */
const proxied = () => authApp({ env: { TRUST_PROXY: '1' } });

const login = (t: TestApp, ip: string, email = 'x@example.org', password = 'falsch') =>
  web(t.app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ email, password });

async function statuses(times: number, send: (i: number) => PromiseLike<{ status: number }>) {
  const result: number[] = [];
  for (let i = 0; i < times; i += 1) result.push((await send(i)).status);
  return result;
}

const all = (status: number, times: number) => Array<number>(times).fill(status);

// scrypt braucht je Aufruf bewusst Zeit.
describe('Versuchsgrenzen', { timeout: 30_000 }, () => {
  it('AK-A-1f: nach 10 Fehlversuchen je IP und E-Mail 429 mit Wartezeit', async () => {
    const t = proxied();
    expect(await statuses(10, () => login(t, '203.0.113.1'))).toEqual(all(401, 10));
    // Groß-/Kleinschreibung der E-Mail umgeht die Grenze nicht.
    const blocked = await login(t, '203.0.113.1', ' X@Example.org ');
    expect([blocked.status, blocked.body.error.code]).toEqual([429, 'ZU_VIELE_VERSUCHE']);
    expect(blocked.body.error.message).toBe(
      'Zu viele Versuche. Bitte versuche es in 15 Minuten erneut.',
    );
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(800);
    expectContract(blocked);
    // Keine Sperre allein nach E-Mail: von woanders geht es weiter.
    expect((await login(t, '203.0.113.2')).status).toBe(401);
  });

  it('AK-A-1f: im Schlüssel zählen nur die ersten 254 Zeichen der E-Mail', async () => {
    const t = proxied();
    const long = 'x'.repeat(254);
    await statuses(10, (i) => login(t, '203.0.113.4', `${long}${i}`));
    expect((await login(t, '203.0.113.4', `${long}anders`)).status).toBe(429);
    expect((await login(t, '203.0.113.4', `${long.slice(1)}y`)).status).toBe(401);
  });

  it('AK-A-1f: erfolgreiche Anmeldungen zählen nicht', async () => {
    const t = authApp();
    await registerNative(t.app, 'lea@example.org');
    const good = () =>
      web(t.app)
        .post('/api/auth/login')
        .send({ email: 'lea@example.org', password: PASSWORD });
    expect(await statuses(12, good)).toEqual(all(200, 12));
  });

  // 30-mal scrypt: allein rund 11 s, für langsamere Rechner doppelt so viel Luft wie die Gruppe.
  it('AK-A-1f: 30 Fehlversuche je IP, auch mit wechselnden E-Mails', { timeout: 60_000 }, async () => {
    const t = proxied();
    const run = await statuses(31, (i) => login(t, '203.0.113.3', `p${i}@example.org`));
    expect(run).toEqual([...all(401, 30), 429]);
  });

  it('AK-A-1f: IPv6 zählt je /56, nicht je Adresse', async () => {
    const t = proxied();
    await statuses(10, (i) => login(t, `2001:db8:1:200::${i + 1}`));
    expect((await login(t, '2001:db8:1:2ff:ffff::9')).status).toBe(429);
    expect((await login(t, '2001:db8:1:300::1')).status).toBe(401);
  });

  it('AK-A-1f: Registrieren 10, Apple/Google 30, Nonce 60 je IP', async () => {
    const t = authApp();
    const post = (path: string) => () => web(t.app).post(`/api/auth/${path}`).send({ name: '', email: '', password: '' });
    expect(await statuses(11, post('register'))).toEqual([...all(400, 10), 429]);
    expect((await statuses(31, post('social'))).at(-1)).toBe(429);
    expect(await statuses(61, post('nonce'))).toEqual([...all(200, 60), 429]);
  });

  const join = (t: TestApp, token: string, ip: string) =>
    request(t.app)
      .post('/api/wg/join')
      .set('Authorization', bearer(token))
      .set('X-Forwarded-For', ip)
      .send({ code: 'FALSCH-222222' });

  it('AK-A-4d: WG beitreten: 10 Fehlversuche je Konto, 30 je IP', async () => {
    const t = proxied();
    const people = [0, 1, 2, 3].map((i) => t.quickUser(`p${i}@example.org`));
    const run = await statuses(11, (i) => join(t, people[0]!.token, `198.51.100.${i}`));
    expect(run).toEqual([...all(404, 10), 429]);
    for (const person of people.slice(1)) {
      await statuses(10, () => join(t, person.token, '198.51.100.99'));
    }
    const fresh = t.quickUser('neu@example.org');
    expect((await join(t, fresh.token, '198.51.100.99')).status).toBe(429);
    expect((await join(t, fresh.token, '198.51.100.100')).status).toBe(404);
  });

  it('AK-A-4d: WG beitreten: 200 Fehlversuche je Stunde für den ganzen Server', async () => {
    const t = proxied();
    const people = Array.from({ length: 20 }, (_, i) => t.quickUser(`s${i}@example.org`));
    const run = await statuses(200, (i) => join(t, people[i % 20]!.token, `10.0.${i % 20}.1`));
    expect(run).toEqual(all(404, 200));
    const blocked = await join(t, t.quickUser('z@example.org').token, '10.9.9.9');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.message).toContain('60 Minuten');
  });

  it('AK-A-7b: 5 falsche alte Passwörter je Konto, dann 429', async () => {
    const t = authApp();
    const { token } = await registerNative(t.app, 'lea@example.org');
    const change = () =>
      request(t.app)
        .put('/api/auth/password')
        .set('Authorization', bearer(token))
        .send({ currentPassword: 'falsch', newPassword: 'ganz-neu-und-lang' });
    expect(await statuses(6, change)).toEqual([...all(403, 5), 429]);
    expectContract(await change());
  });

  it('AK-D-2a: Konto löschen: 5 Fehlversuche je Konto', async () => {
    const t = authApp();
    const { token } = t.quickUser('l@example.org');
    const remove = () =>
      request(t.app).delete('/api/account').set('Authorization', bearer(token)).send({ status: 403 });
    expect(await statuses(6, remove)).toEqual([...all(403, 5), 429]);
  });

  it('AK-A-1f: höchstens 300 Anfragen je Minute und IP unter /api', async () => {
    const t = authApp();
    const run = await statuses(301, () => request(t.app).get('/api/auth/providers'));
    expect(run).toEqual([...all(200, 300), 429]);
  });

  it('AK-A-1f: abschalten lassen sich die Grenzen nur bei NODE_ENV=test', async () => {
    const off = authApp({ env: { RATE_LIMIT_DISABLED: 'true' } });
    expect(await statuses(12, () => login(off, '203.0.113.1'))).toEqual(all(401, 12));
    for (const NODE_ENV of ['production', 'development']) {
      const config = loadConfig({ NODE_ENV, RATE_LIMIT_DISABLED: 'true' });
      expect(config.rateLimitDisabled).toBe(false);
    }
  });
});
