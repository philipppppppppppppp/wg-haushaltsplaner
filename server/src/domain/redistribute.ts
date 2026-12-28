/** Aufgaben an andere weitergeben (Austritt, Entfernen, Abwesenheit): R2 bzw. R3, dann R5. */
import type { Db } from '../db/database.js';
import { loadAway } from './absences.js';
import { distribute } from './assignment.js';
import { dayOf } from './clock.js';
import { expireOffersForTask } from './offers.js';
import { openCounts, setAssignee, type TaskRecord } from './tasks.js';

export interface MovedTask {
  taskId: number;
  revision: number;
}

/**
 * Verteilt die Aufgaben in der übergebenen Reihenfolge (also nach Anlegen) auf die Kandidaten.
 * Ohne Kandidaten bleibt alles. Muss in einer Transaktion laufen.
 */
export function redistribute(
  db: Db,
  wgId: number,
  tasks: readonly TaskRecord[],
  candidates: readonly number[],
  now: Date,
): MovedTask[] {
  const todayDay = dayOf(now);
  const away = loadAway(db, wgId, todayDay);
  const targets = distribute(tasks, candidates, openCounts(db, wgId), away, todayDay);
  return [...targets].map(([taskId, next]) => {
    expireOffersForTask(db, taskId, now);
    return { taskId, revision: setAssignee(db, taskId, next) };
  });
}
