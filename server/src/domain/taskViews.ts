/** Aufbereitung der Aufgaben und Erledigt-Einträge in die Form des API-Vertrags. */
import type { Db } from '../../db/database.js';
import { loadAway } from '../../domain/absences.js';
import { upcomingAfter } from '../../domain/assignment.js';
import { listMembers, personResolver, type PersonRef } from '../../domain/members.js';
import type { TaskRecord } from '../../domain/tasks.js';

export interface TaskView {
  id: number;
  title: string;
  intervalDays: number;
  dueDate: string;
  paused: boolean;
  assignee: PersonRef;
  assigneeAway: boolean;
  upcoming: PersonRef[];
}

export interface CompletionView {
  id: number;
  taskId: number | null;
  title: string;
  person: PersonRef;
  date: string;
}

/** Lädt Mitglieder und Abwesenheiten einmal und formt dann beliebig viele Aufgaben. */
export function taskViewer(db: Db, wgId: number, todayDay: string): (task: TaskRecord) => TaskView {
  const members = listMembers(db, wgId);
  const ids = members.map((m) => m.id);
  const person = personResolver(members);
  const away = loadAway(db, wgId, todayDay);
  return (task) => ({
    id: task.id,
    title: task.title,
    intervalDays: task.intervalDays,
    dueDate: task.dueDate,
    paused: task.paused,
    assignee: person(task.assigneeId),
    assigneeAway: away(task.assigneeId, todayDay),
    upcoming: upcomingAfter(ids, task.assigneeId).map(person),
  });
}

/** Die jüngsten, nicht zurückgenommenen Erledigt-Einträge; `only` wählt einen aus. */
export function listCompletionViews(
  db: Db,
  wgId: number,
  limit: number,
  only: number | null = null,
): CompletionView[] {
  const person = personResolver(listMembers(db, wgId));
  const rows = db
    .prepare(
      `SELECT c.id, CASE WHEN t.deleted_at IS NULL THEN t.id END AS taskId, c.title,
              c.user_id AS userId, c.done_on AS date
       FROM completions c LEFT JOIN tasks t ON t.id = c.task_id
       WHERE c.wg_id = ? AND c.undone_at IS NULL AND (? IS NULL OR c.id = ?)
       ORDER BY c.done_on DESC, c.id DESC LIMIT ?`,
    )
    .all(wgId, only, only, limit) as (Omit<CompletionView, 'person'> & { userId: number })[];
  return rows.map(({ userId, ...row }) => ({ ...row, person: person(userId) }));
}
