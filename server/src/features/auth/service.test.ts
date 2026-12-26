import { sha256 } from '../../middleware/sessions.js';
import { migrate, openDatabase } from '../../db/database.js';
import { contracted, START } from '../../test/fixture.js';
import { PASSWORD } from '../../test/authApp.js';
import { createAuthService } from './service.js';

function setup() {
  const db = openDatabase(':memory:');
  migrate(db);
  const clock = { time: new Date(START), now: () => new Date(clock.time) };
  const auth = createAuthService(db, { ...clock, googleClientIds: [], appleClientIds: [] });
  const count = (table: string) =>
    db.prepare(`SELECT count(*) FROM ${table}`).pluck().get() as number;
  return { db, clock, auth, count };
}

const web = { client: 'web' as const };
const lea = { name: ' Lea ', email: ' Lea@Example.ORG ', password: PASSWORD };

async function failing(promise: Promise<unknown>) {
  const error = await promise.then(
    () => {
      throw new Error('Es wurde kein Fehler geworfen');
    },
    (e: { status: number; code: string; message: string; fields?: Record<string, string> }) => e,
  );
  return error;
}

// scrypt braucht je Aufruf bewusst Zeit.
describe('Konten mit E-Mail', { timeout: 30_000 }, () => {
  it('AK-A-1a: legt Konto und Sitzung an, in der Datenbank stehen nur Hashes', async () => {
    const { db, auth } = setup();
    const session = contracted('Session', await auth.register(lea, web));
    expect(session.isNew).toBe(true);
    expect(session.user).toMatchObject({
      name: 'Lea',
      email: 'lea@example.org',
      hasPassword: true,
      providers: [],
    });
    expect(session.token).toHaveLength(43);
    const stored = JSON.stringify([
      db.prepare('SELECT * FROM users').all(),
      db.prepare('SELECT * FROM sessions').all(),
    ]);
    expect(stored).not.toContain(PASSWORD);
    expect(stored).not.toContain(session.token);
    expect(stored).toContain(sha256(session.token));
    contracted('Me', auth.getMe({ userId: session.user.id }));
  });

  it.each([
    [{ ...lea, email: 'keine-adresse' }, 'email'],
    [{ ...lea, email: `${'a'.repeat(250)}@example.org` }, 'email'],
    [{ ...lea, name: '  \u0007 ' }, 'name'],
    [{ ...lea, name: 'x'.repeat(31) }, 'name'],
    [{ ...lea, password: 'kurz' }, 'password'],
    [{ ...lea, password: 'passwort123' }, 'password'],
  ])('AK-A-1b: %j ergibt 400 am Feld %s, kein Konto', async (input, field) => {
    const { auth, count } = setup();
    const error = await failing(auth.register(input, web));
    expect([error.status, error.code]).toEqual([400, 'UNGUELTIGE_EINGABE']);
    expect(Object.keys(error.fields!)).toEqual([field]);
    expect(count('users')).toBe(0);
  });

  it('AK-A-1c: vergebene E-Mail ergibt 409, auch mit Umlaut in anderer Schreibweise', async () => {
    const { auth, count } = setup();
    await auth.register({ ...lea, email: 'jürgen@Bäcker.example' }, web);
    // „Ü“ als zwei Zeichen (NFD) und groß: trotzdem dasselbe Konto.
    const other = 'JU\u0308RGEN@BÄCKER.EXAMPLE';
    const error = await failing(auth.register({ ...lea, email: other }, web));
    expect([error.status, error.code]).toEqual([409, 'EMAIL_VERGEBEN']);
    expect(error.message).toBe('Für diese E-Mail gibt es schon ein Konto.');
    expect(count('users')).toBe(1);
    const session = await auth.login({ email: other, password: PASSWORD }, web);
    expect(session.user.email).toBe('jürgen@bäcker.example');
  });

  it('AK-A-1d: richtige Daten melden an, jedes Mal mit neuem Token; die alte Sitzung endet', async () => {
    const { auth, count } = setup();
    const first = await auth.register(lea, web);
    const second = contracted(
      'Session',
      await auth.login(
        { email: 'LEA@example.org', password: PASSWORD },
        { client: 'web', oldToken: first.token },
      ),
    );
    expect(second.isNew).toBe(false);
    expect(second.token).not.toBe(first.token);
    expect(count('sessions')).toBe(1);
    expect(auth.getMe({ userId: second.user.id }).wg).toBeNull();
  });

  it('AK-A-1e: unbekannt, falsch und ohne Passwort antworten gleich und gleich schnell', async () => {
    const { db, auth } = setup();
    await auth.register(lea, web);
    db.prepare("INSERT INTO users (email, display_name) VALUES ('nur@example.org', 'N')").run();
    const emails = ['lea@example.org', 'niemand@example.org', 'nur@example.org'];
    const times = emails.map(() => [] as number[]);
    for (let round = 0; round < 3; round += 1) {
      for (const [i, email] of emails.entries()) {
        const start = performance.now();
        const error = await failing(auth.login({ email, password: 'ganz-falsch' }, web));
        times[i]!.push(performance.now() - start);
        expect([error.status, error.code, error.message]).toEqual([
          401,
          'ANMELDUNG_FEHLGESCHLAGEN',
          'E-Mail oder Passwort stimmt nicht.',
        ]);
      }
    }
    const [wrong, unknown, social] = times.map((t) => t.sort((a, b) => a - b)[1]!);
    for (const other of [unknown!, social!]) {
      expect(other / wrong!).toBeGreaterThan(0.4);
      expect(other / wrong!).toBeLessThan(2.5);
    }
  });

  it('AK-A-7d: wird das Passwort während einer Anmeldung geändert, scheitert sie', async () => {
    const { db, auth, count } = setup();
    await auth.register(lea, web);
    const pending = auth.login({ email: lea.email, password: PASSWORD }, web);
    db.prepare("UPDATE users SET password_hash = 'neu'").run();
    expect((await failing(pending)).status).toBe(401);
    expect(count('sessions')).toBe(1);
  });

  it('AK-A-3b: Abmelden löscht genau diese Sitzung, überall abmelden alle', async () => {
    const { auth, count } = setup();
    const first = await auth.register(lea, web);
    await auth.login(lea, { client: 'native' });
    auth.logout(first.token);
    auth.logout(first.token);
    auth.logout();
    expect(count('sessions')).toBe(1);
    auth.logoutAll({ userId: first.user.id });
    expect(count('sessions')).toBe(0);
  });

  it('AK-A-7a, AK-A-7b, AK-A-7c: ändert nur mit altem Passwort und gültigem neuem', async () => {
    const { db, auth } = setup();
    const { user } = await auth.register(lea, web);
    const sessionId = db.prepare('SELECT id FROM sessions').pluck().get() as number;
    const me = { userId: user.id, sessionId };
    const hash = () => db.prepare('SELECT password_hash FROM users').pluck().get();
    const before = hash();

    const wrong = await failing(
      auth.changePassword(me, { currentPassword: 'falsch', newPassword: 'neues-langes-wort' }),
    );
    expect([wrong.status, wrong.code]).toEqual([403, 'PASSWORT_FALSCH']);
    expect(Object.keys(wrong.fields!)).toEqual(['currentPassword']);
    const weak = await failing(
      auth.changePassword(me, { currentPassword: PASSWORD, newPassword: 'passwort123' }),
    );
    expect([weak.status, Object.keys(weak.fields!)]).toEqual([400, ['newPassword']]);
    expect(hash()).toBe(before);

    await auth.changePassword(me, { currentPassword: PASSWORD, newPassword: 'neues-langes-wort' });
    expect((await failing(auth.login(lea, web))).status).toBe(401);
    await auth.login({ email: lea.email, password: 'neues-langes-wort' }, web);
  });

  it('AK-A-7e: Konto ohne Passwort kann keines setzen (409)', async () => {
    const { db, auth } = setup();
    const userId = db
      .prepare("INSERT INTO users (email, display_name) VALUES ('g@example.org', 'G') RETURNING id")
      .pluck()
      .get() as number;
    const error = await failing(
      auth.changePassword(
        { userId, sessionId: 1 },
        { currentPassword: 'x', newPassword: 'neues-langes-wort' },
      ),
    );
    expect([error.status, error.code]).toEqual([409, 'KEIN_PASSWORT']);
  });

  it('AK-A-2b: der Name lässt sich nachträglich ändern, gelöschte Konten sind abgemeldet', async () => {
    const { db, auth } = setup();
    const { user } = await auth.register(lea, web);
    expect(auth.updateMe({ userId: user.id }, { name: ' Lea B. ' }).user.name).toBe('Lea B.');
    expect(() => auth.updateMe({ userId: user.id }, { name: ' ' })).toThrow('Eingaben');
    db.prepare(
      'UPDATE users SET email = NULL, password_hash = NULL, deleted_at = ? WHERE id = ?',
    ).run(START, user.id);
    expect(() => auth.getMe({ userId: user.id })).toThrow('Bitte melde dich an.');
  });
});
