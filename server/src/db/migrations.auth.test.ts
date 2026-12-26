import { migrate, openDatabase, type Db } from './database.js';

const HASH = 'a'.repeat(64);
const TIME = '2026-12-26T12:00:00.000Z';

let db: Db;

const addUser = (email: string | null, name = 'Lena') =>
  Number(
    db.prepare('INSERT INTO users (email, display_name) VALUES (?, ?)').run(email, name)
      .lastInsertRowid,
  );
const addIdentity = (userId: number, provider: string, subject: string) =>
  db
    .prepare('INSERT INTO identities (user_id, provider, subject) VALUES (?, ?, ?)')
    .run(userId, provider, subject);
const addSession = (userId: number, tokenHash = HASH, client = 'web') =>
  db
    .prepare(
      `INSERT INTO sessions (user_id, token_hash, client, created_at, last_used_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(userId, tokenHash, client, TIME, TIME, TIME);
const count = (table: 'identities' | 'sessions') =>
  db.prepare(`SELECT count(*) FROM ${table}`).pluck().get();

beforeEach(() => {
  db = openDatabase(':memory:');
  migrate(db);
});
afterEach(() => db.close());

describe('001_auth', () => {
  it('legt die Tabellen für Konten und Sitzungen an', () => {
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").pluck().all();
    expect(tables).toEqual(
      expect.arrayContaining(['users', 'identities', 'sessions', 'auth_nonces']),
    );
  });

  it('AK-A-1c: E-Mail ist ohne Groß-/Kleinschreibung eindeutig', () => {
    addUser('lena@beispiel.de');
    expect(() => addUser('LENA@Beispiel.de')).toThrow(/UNIQUE/);
  });

  it('prüft Anzeigename und Farbe', () => {
    for (const name of ['', ' Lena', 'x'.repeat(31)]) {
      expect(() => addUser('a@beispiel.de', name)).toThrow(/CHECK/);
    }
    const id = addUser('a@beispiel.de', 'x'.repeat(30));
    expect(() => db.prepare("UPDATE users SET color = 'rot' WHERE id = ?").run(id)).toThrow(/CHECK/);
  });

  it('AK-D-2a: nur gelöschte Konten sind ohne E-Mail, und dann auch ohne Passwort', () => {
    expect(() => addUser(null)).toThrow(/CHECK/);
    const id = addUser('lena@beispiel.de');
    db.prepare("UPDATE users SET password_hash = 'x' WHERE id = ?").run(id);
    const remove = (sql: string) =>
      db.prepare(`UPDATE users SET deleted_at = ?, ${sql} WHERE id = ?`).run(TIME, id);
    expect(() => remove('email = NULL')).toThrow(/CHECK/);
    expect(() => remove('password_hash = NULL')).toThrow(/CHECK/);
    expect(() => remove('email = NULL, password_hash = NULL')).not.toThrow();
    // Die Adresse ist danach wieder frei.
    expect(() => addUser('lena@beispiel.de')).not.toThrow();
  });

  it('AK-A-2b: eine Anbieter-Kennung gehört zu genau einem Konto', () => {
    const lena = addUser('lena@beispiel.de');
    const jonas = addUser('jonas@beispiel.de');
    addIdentity(lena, 'google', 'sub-1');
    expect(() => addIdentity(jonas, 'google', 'sub-1')).toThrow(/UNIQUE/);
    expect(() => addIdentity(lena, 'google', 'sub-2')).toThrow(/UNIQUE/);
    expect(() => addIdentity(lena, 'facebook', 'sub-3')).toThrow(/CHECK/);
    expect(() => addIdentity(lena, 'apple', 'sub-1')).not.toThrow();
  });

  it('speichert Sitzungen nur mit 64 Zeichen Hash, eindeutig und zu einem Konto', () => {
    const id = addUser('lena@beispiel.de');
    addSession(id);
    expect(() => addSession(id)).toThrow(/UNIQUE/);
    expect(() => addSession(id, 'klartext-token')).toThrow(/CHECK/);
    expect(() => addSession(id, 'b'.repeat(64), 'tv')).toThrow(/CHECK/);
    expect(() => addSession(999, 'c'.repeat(64))).toThrow(/FOREIGN KEY/);
  });

  it('entfernt Sitzungen und Verknüpfungen mit dem Konto', () => {
    const id = addUser('lena@beispiel.de');
    addIdentity(id, 'apple', 'sub-1');
    addSession(id);
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    expect(count('identities')).toBe(0);
    expect(count('sessions')).toBe(0);
  });
});
