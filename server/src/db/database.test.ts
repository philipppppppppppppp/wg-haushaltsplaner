import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { migrate, openDatabase } from './database.js';

let dir: string;
const add = (file: string, sql: string) => writeFileSync(path.join(dir, file), sql);

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'wg-migrations-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('openDatabase', () => {
  it('schaltet Fremdschlüssel ein und nutzt WAL bei Dateien', () => {
    const db = openDatabase(path.join(dir, 'neu', 'wg.db'));
    expect(db.pragma('foreign_keys', { simple: true })).toBe(1);
    expect(db.pragma('journal_mode', { simple: true })).toBe('wal');
    db.close();
  });
});

describe('migrate', () => {
  it('wendet Dateien in Reihenfolge genau einmal an', () => {
    add('002_b.sql', 'INSERT INTO a (id) VALUES (1);');
    add('001_a.sql', 'CREATE TABLE a (id INTEGER PRIMARY KEY);');
    add('notiz.txt', 'kein SQL');
    const db = openDatabase(':memory:');
    expect(migrate(db, dir)).toEqual(['001_a.sql', '002_b.sql']);
    expect(migrate(db, dir)).toEqual([]);
    expect(db.prepare('SELECT count(*) FROM a').pluck().get()).toBe(1);
  });

  it('nimmt eine fehlerhafte Migration vollständig zurück', () => {
    add('001_kaputt.sql', 'CREATE TABLE a (id INTEGER); INSERT INTO fehlt VALUES (1);');
    const db = openDatabase(':memory:');
    expect(() => migrate(db, dir)).toThrow(/fehlt/);
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").pluck().all();
    expect(tables).toEqual(['schema_migrations']);
  });

  it('läuft mit den echten Migrationen auf einer leeren Datenbank durch', () => {
    const db = openDatabase(':memory:');
    expect(() => migrate(db)).not.toThrow();
  });
});
