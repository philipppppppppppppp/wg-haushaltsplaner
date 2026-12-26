/** Austritt, Entfernen (und später Kontolöschung): Aufgaben weitergeben, Angebote verfallen. */
import type { Db } from '../db/database.js';
import { loadAway } from './absences.js';
import { distribute } from './assignment.js';
import { dayOf } from './clock.js';
import { listMembers } from './members.js';
import { expireOffersForTask, expireOffersOfUser } from './offers.js';
import { listTasks, openCounts, setAssignee } from './tasks.js';

export interface MovedTask {
  taskId: number;
  revision: number;
}

/**
 * Markiert die Person als ehemalig und verteilt ihre Aufgaben (auch pausierte) nach R2.
 * Muss in einer Transaktion laufen und darf nicht das letzte Mitglied treffen.
 */
export function removeFromWg(db: Db, wgId: number, userId: number, now: Date): MovedTask[] {
  db.prepare('UPDATE memberships SET left_at = ? WHERE wg_id = ? AND user_id = ?').run(
    now.toISOString(),
    wgId,
    userId,
  );
  expireOffersOfUser(db, wgId, userId, now);
  const mine = listTasks(db, wgId)
    .filter((t) => t.assigneeId === userId)
    .sort((a, b) => a.id - b.id);
  const candidates = listMembers(db, wgId).map((m) => m.id);
  const away = loadAway(db, wgId, dayOf(now));
  const targets = distribute(mine, candidates, openCounts(db, wgId), away);
  return [...targets].map(([taskId, next]) => {
    expireOffersForTask(db, taskId, now);
    return { taskId, revision: setAssignee(db, taskId, next) };
  });
}
