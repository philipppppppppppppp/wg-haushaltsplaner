/** Aufgaben-Zugriffe, die mehr als ein Feature braucht. */
import type { Db } from '../db/database.js';
import { notFound } from './errors.js';

export interface TaskRecord {
  id: number;
  wgId: number;
  title: string;
  intervalDays: number;
  dueDate: string;
  assigneeId: number;
  paused: boolean;
  revision: number;
}

const SELECT = `
  SELECT id, wg_id AS wgId, title, interval_days AS intervalDays, due_date AS dueDate,
         assignee_id AS assigneeId, paused, revision
  FROM tasks`;

function fromRow(row: Omit<TaskRecord, 'paused'> & { paused: number }): TaskRecord {
  return { ...row, paused: row.paused === 1 };
}

/** Alle nicht gelöschten Aufgaben der WG: aktive nach Fälligkeit, pausierte zuletzt. */
export function listTasks(db: Db, wgId: number): TaskRecord[] {
  const rows = db
    .prepare(`${SELECT} WHERE wg_id = ? AND deleted_at IS NULL ORDER BY paused, due_date, id`)
    .all(wgId) as Parameters<typeof fromRow>[0][];
  return rows.map(fromRow);
}

/** 404 für gelöschte, unbekannte und fremde Aufgaben. */
export function requireTask(db: Db, wgId: number, taskId: number): TaskRecord {
  const row = db
    .prepare(`${SELECT} WHERE id = ? AND wg_id = ? AND deleted_at IS NULL`)
    .get(taskId, wgId) as Parameters<typeof fromRow>[0] | undefined;
  if (!row) throw notFound();
  return fromRow(row);
}

/** Zahl der offenen (nicht pausierten) Aufgaben je Person. */
export function openCounts(db: Db, wgId: number): Map<number, number> {
  const rows = db
    .prepare(
      `SELECT assignee_id AS userId, COUNT(*) AS n FROM tasks
       WHERE wg_id = ? AND deleted_at IS NULL AND paused = 0 GROUP BY assignee_id`,
    )
    .all(wgId) as { userId: number; n: number }[];
  return new Map(rows.map((r) => [r.userId, r.n]));
}

/** Setzt die zuständige Person und zählt die Revision hoch. Liefert die neue Revision. */
export function setAssignee(db: Db, taskId: number, userId: number): number {
  return db
    .prepare(
      'UPDATE tasks SET assignee_id = ?, revision = revision + 1 WHERE id = ? RETURNING revision',
    )
    .pluck()
    .get(userId, taskId) as number;
}
