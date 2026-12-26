/** Die Antworten des Auth-Service über HTTP, gegen openapi.yaml geprüft. */
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import request from 'supertest';
import { expectContract } from '../../test/contract.js';
import { authApp, bearer, cookieOf, PASSWORD, web } from '../../test/authApp.js';

const lea = { name: 'Lea', email: 'lea@example.org', password: PASSWORD };

// scrypt braucht je Aufruf bewusst Zeit.
describe('Anmeldung über HTTP', { timeout: 30_000 }, () => {
  it('AK-A-1b, AK-A-1c, AK-A-1e: 400, 409 und 401 im Vertragsformat', async () => {
    const t = authApp();
    const register = (body: object) => web(t.app).post('/api/auth/register').send(body);
    const bad = await register({ ...lea, password: 'kurz' });
    expect([bad.status, Object.keys(bad.body.error.fields)]).toEqual([400, ['password']]);
    expectContract(bad);
    expect((await register(lea)).status).toBe(201);
    const taken = await register({ ...lea, email: 'LEA@example.org' });
    expect([taken.status, taken.body.error.code]).toEqual([409, 'EMAIL_VERGEBEN']);
    expectContract(taken);
    const wrong = await web(t.app)
      .post('/api/auth/login')
      .send({ email: lea.email, password: 'falsch' });
    expect([wrong.status, wrong.headers['set-cookie']]).toEqual([401, undefined]);
    expectContract(wrong);
  });

  it('AK-A-2a, AK-A-2b, AK-A-2c, AK-A-7e: Nonce, Social Login, kein Passwort', async () => {
    const { publicKey, privateKey } = await generateKeyPair('RS256');
    const jwks = createLocalJWKSet({
      keys: [{ ...(await exportJWK(publicKey)), alg: 'RS256' }],
    });
    const t = authApp({ env: { GOOGLE_CLIENT_IDS: 'web.google' }, keys: { google: jwks } });
    const providers = await request(t.app).get('/api/auth/providers');
    expect(providers.body).toEqual({ google: { clientId: 'web.google' }, apple: null });
    expectContract(providers);

    const nonce = await web(t.app).post('/api/auth/nonce');
    expectContract(nonce);
    const seconds = t.clock.now().getTime() / 1000;
    const idToken = await new SignJWT({
      email: 'kim@example.org',
      email_verified: true,
      name: 'Kim',
      nonce: (nonce.body as { nonce: string }).nonce,
    })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer('accounts.google.com')
      .setAudience('web.google')
      .setSubject('42')
      .setIssuedAt(seconds)
      .setExpirationTime(seconds + 300)
      .sign(privateKey);
    const body = { provider: 'google', idToken, nonce: (nonce.body as { nonce: string }).nonce };
    const res = await web(t.app).post('/api/auth/social').send(body);
    expect([res.status, res.body.isNew, res.body.token]).toEqual([200, true, undefined]);
    expectContract(res);

    const replay = await web(t.app).post('/api/auth/social').send(body);
    expect(replay.status).toBe(401);
    expectContract(replay);

    const change = await web(t.app)
      .put('/api/auth/password')
      .set('Cookie', cookieOf(res))
      .send({ currentPassword: 'x', newPassword: 'ganz-neu-und-lang' });
    expect([change.status, change.body.error.code]).toEqual([409, 'KEIN_PASSWORT']);
    expectContract(change);
    expect(t.db.prepare('SELECT count(*) FROM users').pluck().get()).toBe(1);
  });

  it('AK-A-7b: falsches altes Passwort ergibt 403 am Feld, die Sitzung bleibt', async () => {
    const t = authApp();
    const res = await request(t.app)
      .post('/api/auth/register')
      .set('X-WG-Client', 'native')
      .send(lea);
    const auth = bearer((res.body as { token: string }).token);
    const wrong = await request(t.app)
      .put('/api/auth/password')
      .set('Authorization', auth)
      .send({ currentPassword: 'falsch', newPassword: 'ganz-neu-und-lang' });
    expect([wrong.status, Object.keys(wrong.body.error.fields)]).toEqual([403, ['currentPassword']]);
    expectContract(wrong);
    expect((await request(t.app).get('/api/auth/me').set('Authorization', auth)).status).toBe(200);
  });
});
