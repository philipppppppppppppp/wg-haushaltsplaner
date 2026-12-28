/**
 * Startlagen der Minispiele: je Person, WG und Spiel höchstens eine. Sie bleibt samt dem einmal
 * abgeschickten Ergebnis bestehen, bis jemand dagegen gespielt oder das Duell abgelehnt hat.
 * Zurückziehen und Verfall (R5, Austritt) rühren sie nicht an. Alle Funktionen laufen in der
 * Transaktion des Aufrufers: Schlägt diese fehl, wird nichts gespeichert oder freigegeben.
 */
import { randomInt } from 'node:crypto';
import type { GameId } from 'spiele';
import type { Db } from '../../db/database.js';
import type { Actor } from '../../domain/actor.js';
import { notFound } from '../../domain/errors.js';
import { AppError } from '../../lib/errors.js';
import {
  invalid,
  logEntry,
  MISSING_LOG_MESSAGE,
  PLAYED_MESSAGE,
  type Stored,
} from './entry.js';

export interface DuelRun {
  runId: number;
  game: GameId;
  seed: number;
  /** Das feste Ergebnis, sobald abgeschickt. Nur die eigene Person bekommt es. */
  score: number | null;
}

type StoredRun = DuelRun & { log: string | null };

const SEEDS = 2 ** 32;

/** Je Person und Spiel ist höchstens ein Minispiel-Duell offen. */
function assertNoOpenDuel(db: Db, actor: Actor, game: GameId): void {
  const open = db
    .prepare(
      `SELECT 1 FROM duels
       WHERE wg_id = ? AND challenger_id = ? AND game = ? AND status = 'open'`,
    )
    .get(actor.wgId, actor.userId, game);
  if (!open) return;
  throw new AppError(
    409,
    'DUELL_LAEUFT',
    'Deine Herausforderung in diesem Spiel ist noch offen. Warte, bis die andere Person gespielt hat, oder zieh sie zurück.',
  );
}

/** Die bestehende Startlage, sonst eine neue. */
export function startRun(db: Db, actor: Actor, game: GameId, now: Date): DuelRun {
  assertNoOpenDuel(db, actor, game);
  db.prepare(
    `INSERT INTO duel_runs (wg_id, user_id, game, seed, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (wg_id, user_id, game) DO NOTHING`,
  ).run(actor.wgId, actor.userId, game, randomInt(SEEDS), now.toISOString());
  return db
    .prepare(
      `SELECT id AS runId, game, seed, score FROM duel_runs
       WHERE wg_id = ? AND user_id = ? AND game = ?`,
    )
    .get(actor.wgId, actor.userId, game) as DuelRun;
}

/**
 * Was eine Herausforderung aus der eigenen Startlage der eigenen WG einsetzt; sonst 404. Noch nicht
 * gespielt: Das Protokoll ist Pflicht und wird mit den Punkten festgehalten. Schon gespielt: Es gilt
 * das gespeicherte Ergebnis, ein neues Protokoll wird abgewiesen.
 */
export function submitRun(
  db: Db,
  actor: Actor,
  input: { runId: number; log?: string },
): { game: GameId; seed: number; entry: Stored } {
  const run = db
    .prepare(
      `SELECT id AS runId, game, seed, score, log FROM duel_runs
       WHERE id = ? AND wg_id = ? AND user_id = ?`,
    )
    .get(input.runId, actor.wgId, actor.userId) as StoredRun | undefined;
  if (!run) throw notFound();
  const { game, seed } = run;
  assertNoOpenDuel(db, actor, game);
  if (run.log !== null) {
    if (input.log !== undefined) throw invalid('log', PLAYED_MESSAGE);
    return { game, seed, entry: { moves: null, log: run.log, score: run.score } };
  }
  if (input.log === undefined) throw invalid('log', MISSING_LOG_MESSAGE);
  const entry = logEntry({ log: input.log }, game, seed);
  db.prepare('UPDATE duel_runs SET log = ?, score = ? WHERE id = ?').run(
    entry.log,
    entry.score,
    run.runId,
  );
  return { game, seed, entry };
}

/** Gegen die Startlage wurde gespielt oder das Duell abgelehnt: Die nächste ist neu. */
export function releaseRun(db: Db, wgId: number, userId: number, game: GameId): void {
  db.prepare('DELETE FROM duel_runs WHERE wg_id = ? AND user_id = ? AND game = ?').run(
    wgId,
    userId,
    game,
  );
}
