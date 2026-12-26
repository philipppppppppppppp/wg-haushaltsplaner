/** Austritt, Entfernen (und später Kontolöschung): Aufgaben weitergeben, Angebote verfallen. */
import type { Db } from '../db/database.js';
import { loadAway } from './absences.js';
import { distribute } from './assignment.js';
import { dayOf } from './clock.js';
import { listMembers, personResolver, type PersonRef } from './members.js';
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

export interface LeaveResult {
  wgDeleted: boolean;
  reassignedCount: number;
  newAdmin: PersonRef | null;
}

/** AK-A-6b: Ohne verbliebenen Admin rückt das am längsten beigetretene Mitglied nach. */
function promoteSuccessor(db: Db, wgId: number): PersonRef | null {
  const members = listMembers(db, wgId);
  const [oldest] = members;
  if (!oldest || members.some((m) => m.role === 'admin')) return null;
  db.prepare("UPDATE memberships SET role = 'admin' WHERE wg_id = ? AND user_id = ?").run(
    wgId,
    oldest.id,
  );
  return personResolver(members)(oldest.id);
}

/**
 * Endgültiger Austritt (WG verlassen, Konto löschen). Die letzte Person löscht die WG samt
 * Daten (AK-A-6c, ON DELETE CASCADE). Muss in einer Transaktion laufen.
 */
export function leaveWg(db: Db, wgId: number, userId: number, now: Date): LeaveResult {
  if (listMembers(db, wgId).length <= 1) {
    db.prepare('DELETE FROM wgs WHERE id = ?').run(wgId);
    return { wgDeleted: true, reassignedCount: 0, newAdmin: null };
  }
  const moved = removeFromWg(db, wgId, userId, now);
  db.prepare('DELETE FROM absences WHERE wg_id = ? AND user_id = ?').run(wgId, userId);
  const newAdmin = promoteSuccessor(db, wgId);
  return { wgDeleted: false, reassignedCount: moved.length, newAdmin };
}
