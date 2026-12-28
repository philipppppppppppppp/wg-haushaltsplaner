/** Apple und Google mit eigenen Testschlüsseln, ohne Netz. */
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { migrate, openDatabase } from '../../db/database.js';
import { sha256 } from '../../middleware/sessions.js';
import { contracted, START } from '../../test/fixture.js';
import { createAuthService, type AuthDeps } from './service.js';

type Key = Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];
let key: Key;
let foreignKey: Key;
let keys: NonNullable<AuthDeps['keys']>;

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  key = pair.privateKey;
  foreignKey = (await generateKeyPair('RS256')).privateKey;
  const jwks = createLocalJWKSet({
    keys: [{ ...(await exportJWK(pair.publicKey)), kid: 'test', alg: 'RS256' }],
  });
  keys = { google: jwks, apple: jwks };
});

afterEach(() => vi.unstubAllGlobals());

const seconds = Date.parse(START) / 1000;
const ISS = { google: 'https://accounts.google.com', apple: 'https://appleid.apple.com' };

function setup(overrides: Partial<AuthDeps> = {}) {
  const db = openDatabase(':memory:');
  migrate(db);
  const clock = { time: new Date(START), now: () => new Date(clock.time) };
  const auth = createAuthService(db, {
    now: clock.now,
    googleClientIds: ['web.google', 'ios.google'],
    appleClientIds: ['de.wgplaner.app'],
    keys,
    ...overrides,
  });
  const count = (table: string) =>
    db.prepare(`SELECT count(*) FROM ${table}`).pluck().get() as number;
  return { db, clock, auth, count };
}

interface TokenOptions {
  provider?: 'apple' | 'google';
  claims?: Record<string, unknown>;
  signWith?: Key;
}

function token(nonce: string, { provider = 'google', claims = {}, signWith }: TokenOptions = {}) {
  const payload = {
    iss: ISS[provider],
    aud: provider === 'google' ? 'web.google' : 'de.wgplaner.app',
    sub: 'sub-1',
    email: 'Kim@Example.org',
    email_verified: provider === 'google' ? true : 'true',
    name: 'Kim Sommer',
    nonce,
    iat: seconds,
    exp: seconds + 600,
    ...claims,
  };
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'RS256', kid: 'test' })
    .sign(signWith ?? key);
}

const web = { client: 'web' as const };

async function signIn(t: ReturnType<typeof setup>, options: TokenOptions = {}, name?: string) {
  const { nonce } = t.auth.createNonce();
  const provider = options.provider ?? 'google';
  const idToken = await token(nonce, options);
  return t.auth.loginSocial({ provider, idToken, nonce, ...(name && { name }) }, web);
}

describe('Apple und Google', () => {
  it('AK-A-2a: nennt je Anbieter die erste Client-ID oder null', () => {
    expect(contracted('Providers', setup().auth.providers())).toEqual({
      google: { clientId: 'web.google' },
      apple: { clientId: 'de.wgplaner.app' },
    });
    const off = setup({ googleClientIds: [], appleClientIds: [] }).auth.providers();
    expect(off).toEqual({ google: null, apple: null });
  });

  it('AK-A-2a: ohne Client-ID gibt es die Anmeldung nicht (404)', async () => {
    const t = setup({ googleClientIds: [] });
    await expect(signIn(t)).rejects.toMatchObject({ status: 404, code: 'ANBIETER_NICHT_AKTIV' });
  });

  it('AK-A-2b: legt beim ersten Mal ein Konto an und erkennt es wieder', async () => {
    const t = setup();
    const first = contracted('Session', await signIn(t));
    expect(first.isNew).toBe(true);
    expect(first.user).toMatchObject({
      name: 'Kim Sommer',
      email: 'kim@example.org',
      hasPassword: false,
      providers: ['google'],
    });
    // Beim Wiederkommen zählt nur (Anbieter, sub); E-Mail und Name im Token sind egal.
    const again = await signIn(t, { claims: { email: 'neu@example.org', name: 'Anders' } });
    expect([again.isNew, again.user.id, again.user.email]).toEqual([
      false,
      first.user.id,
      'kim@example.org',
    ]);
    expect(t.count('users')).toBe(1);
    expect(t.count('auth_nonces')).toBe(0);
  });

  it('AK-A-2b: Apple-Name kommt von der App, Nonce darf als SHA-256 im Token stehen', async () => {
    const t = setup();
    const { nonce } = t.auth.createNonce();
    const idToken = await token(sha256(nonce), { provider: 'apple' });
    const session = await t.auth.loginSocial(
      { provider: 'apple', idToken, nonce, name: `  Noa\u0000 ${'x'.repeat(40)} ` },
      web,
    );
    expect(session.user.name).toBe(`Noa ${'x'.repeat(26)}`);
    expect(session.user.providers).toEqual(['apple']);
  });

  it('AK-A-2b: ohne Namen heißt das Konto „Neues Mitglied“', async () => {
    const session = await signIn(setup(), { provider: 'apple' });
    expect(session.user.name).toBe('Neues Mitglied');
  });

  it('AK-A-2b: ein nach dem Kürzen unsichtbarer Name wird zu „Neues Mitglied“', async () => {
    const name = `${'\u200B'.repeat(30)}x`;
    const session = await signIn(setup(), { claims: { name } });
    expect(session.user.name).toBe('Neues Mitglied');
  });

  it.each<[string, TokenOptions]>([
    ['unsichtbarem Zeichen in der E-Mail', { claims: { email: 'k\u200Bim@example.org' } }],
    ['falschem iss', { claims: { iss: 'https://boese.example' } }],
    ['falschem aud', { claims: { aud: 'andere-app' } }],
    ['abgelaufenem Token', { claims: { exp: seconds - 120 } }],
    ['fehlendem exp', { claims: { exp: undefined } }],
    ['fehlendem iat', { claims: { iat: undefined } }],
    ['fehlendem sub', { claims: { sub: undefined } }],
    ['leerem sub', { claims: { sub: '' } }],
    ['falscher nonce', { claims: { nonce: 'x'.repeat(43) } }],
    ['fehlender nonce', { claims: { nonce: undefined } }],
    ['unbestätigter E-Mail', { claims: { email_verified: false } }],
    ['fehlender E-Mail', { claims: { email: undefined } }],
    ['Google mit gehashter nonce', { claims: { nonce: 'a'.repeat(64) } }],
  ])('AK-A-2c: 401 bei %s, kein Konto', async (_label, options) => {
    const t = setup();
    await expect(signIn(t, options)).rejects.toMatchObject({
      status: 401,
      code: 'TOKEN_UNGUELTIG',
    });
    expect(t.count('users')).toBe(0);
  });

  it('AK-A-2c: 401 bei fremder Signatur, manipuliertem Inhalt, HS256 und „none“', async () => {
    const t = setup();
    const { nonce } = t.auth.createNonce();
    const good = await token(nonce);
    const [head, , signature] = good.split('.');
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const claims = {
      iss: ISS.google,
      aud: 'web.google',
      sub: 'admin',
      nonce,
      iat: seconds,
      exp: seconds + 600,
    };
    const hmac = await new SignJWT(claims)
      .setProtectedHeader({ alg: 'HS256' })
      .sign(new TextEncoder().encode('g'.repeat(32)));
    const forged = [
      await token(nonce, { signWith: foreignKey }),
      `${head}.${encode(claims)}.${signature}`,
      `${encode({ alg: 'none' })}.${encode(claims)}.`,
      hmac,
      'kein-token',
    ];
    for (const idToken of forged) {
      await expect(
        t.auth.loginSocial({ provider: 'google', idToken, nonce }, web),
      ).rejects.toMatchObject({ status: 401 });
    }
    expect(t.count('users')).toBe(0);
  });

  it('AK-A-2c: jede Nonce gilt nur einmal und nur 10 Minuten', async () => {
    const t = setup();
    const { nonce, expiresAt } = contracted('Nonce', t.auth.createNonce());
    expect(Date.parse(expiresAt) - Date.parse(START)).toBe(600_000);
    expect(t.db.prepare('SELECT nonce_hash FROM auth_nonces').pluck().get()).toBe(sha256(nonce));
    const input = { provider: 'google' as const, idToken: await token(nonce), nonce };
    await t.auth.loginSocial(input, web);
    await expect(t.auth.loginSocial(input, web)).rejects.toMatchObject({ status: 401 });

    const late = t.auth.createNonce().nonce;
    const idToken = await token(late, { claims: { exp: seconds + 3600 } });
    t.clock.time = new Date(Date.parse(START) + 600_001);
    await expect(
      t.auth.loginSocial({ provider: 'google', idToken, nonce: late }, web),
    ).rejects.toMatchObject({ status: 401 });
  });

  it.each([
    ['E-Mail und Passwort', 'hash', null],
    ['Google', null, 'google'],
    ['Apple', null, 'apple'],
  ])('AK-A-2d: verknüpft nie automatisch, verweist auf %s', async (way, hash, provider) => {
    const t = setup();
    const userId = t.db
      .prepare(
        "INSERT INTO users (email, display_name, password_hash) VALUES ('kim@example.org', 'K', ?) RETURNING id",
      )
      .pluck()
      .get(hash) as number;
    if (provider) {
      t.db
        .prepare('INSERT INTO identities (user_id, provider, subject) VALUES (?, ?, ?)')
        .run(userId, provider, 'fremd');
    }
    await expect(signIn(t)).rejects.toMatchObject({
      status: 409,
      code: 'KONTO_VORHANDEN',
      message: `Melde dich mit ${way} an.`,
    });
    expect([t.count('users'), t.count('sessions')]).toEqual([1, 0]);
    expect(t.count('identities')).toBe(provider ? 1 : 0);
  });

  it.each([
    ['Netzfehler', () => Promise.reject(new TypeError('fetch failed'))],
    ['Fehlerseite', () => Promise.resolve(new Response('kaputt', { status: 500 }))],
  ])('AK-A-2c: %s beim Schlüsselabruf ergibt 503, kein Konto', async (_label, answer) => {
    const fetched = vi.fn(answer);
    vi.stubGlobal('fetch', fetched);
    const t = setup({ keys: undefined });
    await expect(signIn(t)).rejects.toMatchObject({
      status: 503,
      code: 'ANBIETER_NICHT_ERREICHBAR',
    });
    expect(String(fetched.mock.calls[0]?.at(0 as never))).toBe(
      'https://www.googleapis.com/oauth2/v3/certs',
    );
    expect(t.count('users')).toBe(0);
  });
});
