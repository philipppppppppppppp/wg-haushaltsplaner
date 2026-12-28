/** Offene Startlagen der Minispiele: je Person und Spiel höchstens eine, einmal verwendbar. */
import { randomInt } from 'node:crypto';
import type { GameId } from 'spiele';
import type { Db } from '../../db/database.js';
import type { Actor } from '../../domain/actor.js';
import { notFound } from '../../domain/errors.js';

export interface DuelRun {
  runId: number;
  game: GameId;
  seed: number;
}

const SEEDS = 2 ** 32;

/** Dieselbe Startlage, solange sie nicht abgeschickt ist. */
export function startRun(db: Db, actor: Actor, game: GameId, now: Date): DuelRun {
  db.prepare(
    `INSERT INTO duel_runs (wg_id, user_id, game, seed, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (wg_id, user_id, game) DO NOTHING`,
  ).run(actor.wgId, actor.userId, game, randomInt(SEEDS), now.toISOString());
  return db
    .prepare(
      `SELECT id AS runId, game, seed FROM duel_runs
       WHERE wg_id = ? AND user_id = ? AND game = ?`,
    )
    .get(actor.wgId, actor.userId, game) as DuelRun;
}

/**
 * Verbraucht die eigene Startlage der eigenen WG; sonst 404. Läuft in der Transaktion des
 * Herausforderns: Schlägt das fehl, bleibt die Startlage erhalten.
 */
export function takeRun(db: Db, actor: Actor, runId: number): DuelRun {
  const run = db
    .prepare(
      `DELETE FROM duel_runs WHERE id = ? AND wg_id = ? AND user_id = ?
       RETURNING id AS runId, game, seed`,
    )
    .get(runId, actor.wgId, actor.userId) as DuelRun | undefined;
  if (!run) throw notFound();
  return run;
}
