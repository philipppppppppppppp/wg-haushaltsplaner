/**
 * Verfall offener Angebote (R5). Die Duelle (spätere Migration) kommen hier dazu,
 * damit Haushaltsplan, Tausch und WG nichts voneinander importieren müssen.
 */
import type { Db } from '../db/database.js';

/** Verfallen alle offenen Angebote mit dieser Aufgabe. Liefert ihre IDs (für Rückgängig). */
export function expireOffersForTask(db: Db, taskId: number, now: Date, exceptSwapId = 0): number[] {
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
 * Wer geht, verliert sofort alle offenen Angebote, als Anbieter wie als Angesprochener.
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
