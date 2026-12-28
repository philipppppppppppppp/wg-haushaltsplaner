/** Migration 005: Alte Duelle überleben den Neuaufbau der Tabelle. */
import { copyFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate, openDatabase } from './database.js';

const MIGRATIONS = fileURLToPath(new URL('./migrations', import.meta.url));

let directory: string;
beforeEach(() => {
  directory = mkdtempSync(path.join(tmpdir(), 'wg-migration-'));
});
afterEach(() => rmSync(directory, { recursive: true, force: true }));

/** Datenbank im Stand vor den Minispielen, mit je einem Duell pro Status. */
function before() {
  for (const file of readdirSync(MIGRATIONS).filter((name) => name < '005')) {
    copyFileSync(path.join(MIGRATIONS, file), path.join(directory, file));
  }
  const db = openDatabase(':memory:');
  migrate(db, directory);
  db.exec(`
    INSERT INTO users (id, email, display_name) VALUES (1, 'a@wg.local', 'A'), (2, 'b@wg.local', 'B');
    INSERT INTO wgs (id, name, invite_code, created_at) VALUES (1, 'WG', 'CODE', 'x');
    INSERT INTO tasks (id, wg_id, title, interval_days, due_date, assignee_id, created_at)
    VALUES (1, 1, 'Bad', 7, '2027-01-01', 1, 'x'), (2, 1, 'Flur', 7, '2027-01-01', 2, 'x');
    INSERT INTO duels (id, wg_id, challenger_id, opponent_id, challenger_task_id, opponent_task_id,
                       challenger_moves, opponent_moves, status, created_at, resolved_at)
    VALUES (1, 1, 1, 2, 1, NULL, 'rps', NULL, 'open', 'a', NULL),
           (2, 1, 1, 2, 1, 2, 'rrr', 'ppp', 'finished', 'b', 'c'),
           (3, 1, 1, 2, 1, NULL, NULL, NULL, 'declined', 'd', 'e'),
           (4, 1, 1, 2, 1, NULL, NULL, NULL, 'withdrawn', 'f', 'g'),
           (5, 1, 1, 2, 1, NULL, NULL, NULL, 'expired', 'h', 'i'),
           (9, 1, 1, 2, 1, NULL, NULL, NULL, 'expired', 'j', 'k');
    DELETE FROM duels WHERE id = 9;
  `);
  return db;
}

it('Zeilen, Fremdschlüssel, Trigger, Indizes und ID-Zählung bleiben', () => {
  const db = before();
  const columns = `id, wg_id, challenger_id, opponent_id, challenger_task_id, opponent_task_id,
    challenger_moves, opponent_moves, status, created_at, resolved_at`;
  const rows = () => db.prepare(`SELECT ${columns} FROM duels ORDER BY id`).all();
  const indexes = () =>
    db.prepare("SELECT name FROM sqlite_master WHERE tbl_name = 'duels' AND type <> 'table'")
      .pluck()
      .all()
      .sort();
  const [old, oldIndexes] = [rows(), indexes()];
  expect(old).toHaveLength(5);

  expect(migrate(db)).toEqual(['005_minispiele.sql']);

  expect(rows()).toEqual(old);
  expect(indexes()).toEqual([...oldIndexes, 'duels_open_game'].sort());
  expect(db.pragma('foreign_key_check')).toEqual([]);
  expect(db.prepare('SELECT DISTINCT game, seed FROM duels').all()).toEqual([
    { game: 'ssp', seed: null },
  ]);
  const reopen = "UPDATE duels SET status = 'open', resolved_at = NULL WHERE id = 3";
  expect(() => db.exec(reopen)).toThrow('beendetes Duell');
  const next = db.prepare(
    `INSERT INTO duels (wg_id, challenger_id, opponent_id, challenger_task_id, challenger_moves,
                        created_at) VALUES (1, 1, 2, 1, 'rps', 'x') RETURNING id`,
  );
  expect(next.pluck().get()).toBe(10);
  // Die Verweise wirken weiter: Mit der Aufgabe verschwinden ihre Duelle.
  db.exec('DELETE FROM tasks WHERE id = 1');
  expect(rows()).toEqual([]);
});

it.each([
  "game = 'setzkasten'",
  'seed = 1',
  "challenger_log = '000'",
  'challenger_score = 5',
])('lehnt ein halbes Minispiel ab: %s', (change) => {
  const db = before();
  migrate(db);
  expect(() => db.exec(`UPDATE duels SET ${change} WHERE id = 1`)).toThrow(/CHECK/);
});

it.each([
  "UPDATE duels SET challenger_score = 5.5 WHERE id = 20",
  "UPDATE duels SET challenger_score = 'viel' WHERE id = 20",
  "UPDATE duel_runs SET score = 5.5",
  "UPDATE duel_runs SET score = NULL",
  "UPDATE duel_runs SET log = NULL",
])('nur ganze Punkte, Protokoll und Punkte nur zusammen: %s', (change) => {
  const db = before();
  migrate(db);
  db.exec(`
    INSERT INTO duels (id, wg_id, challenger_id, opponent_id, challenger_task_id, game, seed,
                       challenger_log, challenger_score, created_at)
    VALUES (20, 1, 1, 2, 1, 'setzkasten', 1, '000', 5, 'x');
    INSERT INTO duel_runs (wg_id, user_id, game, seed, log, score, created_at)
    VALUES (1, 1, 'setzkasten', 1, '000', 5, 'x');
  `);
  expect(() => db.exec(change)).toThrow(/CHECK/);
});

it('je Person und Spiel höchstens ein offenes Minispiel-Duell, bei ssp beliebig viele', () => {
  const db = before();
  migrate(db);
  const add = db.prepare(
    `INSERT INTO duels (wg_id, challenger_id, opponent_id, challenger_task_id, game, seed,
                        challenger_log, challenger_score, challenger_moves, created_at)
     VALUES (1, 1, 2, 1, ?, ?, ?, ?, ?, 'x')`,
  );
  const mini = () => add.run('setzkasten', 1, '000', 5, null);
  mini();
  expect(mini).toThrow(/UNIQUE/);
  expect(() => add.run('ssp', null, null, null, 'rps')).not.toThrow();
});
