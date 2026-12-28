/**
 * Verfall offener Tausch-Angebote und Duelle (R5), an einer Stelle, damit Haushaltsplan, Tausch,
 * Duell und WG nichts voneinander importieren müssen. Duelle leben nie wieder auf (Züge bzw. Protokoll
 * und Punkte werden dabei gelöscht), auch nicht durch ein Rückgängig. Die Startlage eines Minispiels
 * und ihr Ergebnis in `duel_runs` bleiben bewusst bestehen.
 */
import type { Db } from '../db/database.js';

const EXPIRE_DUELS = `UPDATE duels SET status = 'expired', challenger_moves = NULL,
  challenger_log = NULL, challenger_score = NULL, resolved_at = ? WHERE status = 'open'`;

/**
 * Verfallen alle offenen Angebote und Duelle mit dieser Aufgabe.
 * Liefert die IDs der Tausch-Angebote (für Rückgängig).
 */
export function expireOffersForTask(db: Db, taskId: number, now: Date, exceptSwapId = 0): number[] {
  db.prepare(`${EXPIRE_DUELS} AND challenger_task_id = ?`).run(now.toISOString(), taskId);
  return db
    .prepare(
      `UPDATE swaps SET status = 'expired', resolved_at = ?
       WHERE status = 'open' AND id <> ? AND (task_id = ? OR counter_task_id = ?)
       RETURNING id`,
    )
    .pluck()
    .all(now.toISOString(), exceptSwapId, taskId, taskId) as number[];
}

/**
 * Wer geht, verliert sofort alle offenen Angebote und Duelle, egal auf welcher Seite.
 * `party_left` hält fest, dass auch schon verfallene nie mehr aufleben (selbst nach Wiedereintritt).
 */
export function expireOffersOfUser(db: Db, wgId: number, userId: number, now: Date): void {
  db.prepare(
    `UPDATE swaps SET party_left = 1
     WHERE wg_id = ? AND status IN ('open', 'expired') AND (from_user_id = ? OR to_user_id = ?)`,
  ).run(wgId, userId, userId);
  db.prepare(
    `UPDATE swaps SET status = 'expired', resolved_at = ?
     WHERE wg_id = ? AND status = 'open' AND (from_user_id = ? OR to_user_id = ?)`,
  ).run(now.toISOString(), wgId, userId, userId);
  db.prepare(`${EXPIRE_DUELS} AND wg_id = ? AND (challenger_id = ? OR opponent_id = ?)`).run(
    now.toISOString(),
    wgId,
    userId,
    userId,
  );
}

/** Holt durch Abhaken verfallene Angebote zurück, sofern sie noch zum Plan passen. */
export function reviveOffers(db: Db, swapIds: readonly number[]): void {
  const revive = db.prepare(
    `UPDATE swaps SET status = 'open', resolved_at = NULL
     WHERE id = ? AND status = 'expired' AND party_left = 0
       AND EXISTS (SELECT 1 FROM tasks t WHERE t.id = swaps.task_id
                   AND t.assignee_id = swaps.from_user_id AND t.paused = 0 AND t.deleted_at IS NULL)
       AND (counter_task_id IS NULL
            OR EXISTS (SELECT 1 FROM tasks t WHERE t.id = swaps.counter_task_id
                       AND t.assignee_id = swaps.to_user_id AND t.paused = 0 AND t.deleted_at IS NULL))`,
  );
  for (const id of swapIds) revive.run(id);
}
