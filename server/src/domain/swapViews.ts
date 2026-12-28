/** Aufbereitung der Tausch-Angebote in die Form des API-Vertrags. */
import type { Db } from '../../db/database.js';
import { listMembers, personResolver, type PersonRef } from '../../domain/members.js';

export type SwapStatus = 'open' | 'accepted' | 'declined' | 'withdrawn' | 'expired';

interface TaskBrief {
  id: number;
  title: string;
  dueDate: string;
}

export interface SwapView {
  id: number;
  from: PersonRef;
  to: PersonRef;
  task: TaskBrief;
  counterTask: TaskBrief | null;
  status: SwapStatus;
  createdAt: string;
  resolvedAt: string | null;
}

export interface SwapRow {
  id: number;
  fromUserId: number;
  toUserId: number;
  taskId: number;
  counterTaskId: number | null;
  status: SwapStatus;
  createdAt: string;
  resolvedAt: string | null;
  title: string;
  dueDate: string;
  counterTitle: string | null;
  counterDueDate: string | null;
}

const SELECT = `
  SELECT s.id, s.from_user_id AS fromUserId, s.to_user_id AS toUserId, s.task_id AS taskId,
         s.counter_task_id AS counterTaskId, s.status, s.created_at AS createdAt,
         s.resolved_at AS resolvedAt, t.title, t.due_date AS dueDate,
         c.title AS counterTitle, c.due_date AS counterDueDate
  FROM swaps s
  JOIN tasks t ON t.id = s.task_id
  LEFT JOIN tasks c ON c.id = s.counter_task_id`;

export function selectSwaps(db: Db, tail: string, ...params: unknown[]): SwapRow[] {
  return db.prepare(`${SELECT} ${tail}`).all(...params) as SwapRow[];
}

export function swapViewer(db: Db, wgId: number): (row: SwapRow) => SwapView {
  const person = personResolver(listMembers(db, wgId));
  return (row) => ({
    id: row.id,
    from: person(row.fromUserId),
    to: person(row.toUserId),
    task: { id: row.taskId, title: row.title, dueDate: row.dueDate },
    counterTask:
      row.counterTaskId === null
        ? null
        : { id: row.counterTaskId, title: row.counterTitle!, dueDate: row.counterDueDate! },
    status: row.status,
    createdAt: row.createdAt,
    resolvedAt: row.resolvedAt,
  });
}
