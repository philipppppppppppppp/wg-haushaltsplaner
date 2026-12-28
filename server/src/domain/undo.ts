/** Rückgängig (R10): 10 Minuten, für die handelnde Person und Admins. */
import type { Db } from '../db/database.js';
import type { Actor } from './actor.js';
import { undoForbidden, undoImpossible } from './errors.js';

export const UNDO_WINDOW_MS = 10 * 60 * 1000;

export type UndoKind =
  | 'task_delete'
  | 'task_complete'
  | 'member_remove'
  | 'expense_delete'
  | 'item_remove'
  | 'absence_delete';

export interface UndoOperation<T> {
  id: number;
  actorId: number;
  createdAt: string;
  undoneAt: string | null;
  snapshot: T;
}

export function undoUntil(now: Date): string {
  return new Date(now.getTime() + UNDO_WINDOW_MS).toISOString();
}

export function assertMayUndo(actor: Actor, actorId: number): void {
  if (actor.userId !== actorId && actor.role !== 'admin') throw undoForbidden();
}

/** Wirft 409, wenn der Vorgang schon zurückgenommen oder zu alt ist. */
export function assertStillUndoable(
  operation: Pick<UndoOperation<unknown>, 'createdAt' | 'undoneAt'>,
  now: Date,
): void {
  const age = now.getTime() - Date.parse(operation.createdAt);
  if (operation.undoneAt !== null || age > UNDO_WINDOW_MS) throw undoImpossible();
}

export function recordUndo(
  db: Db,
  entry: {
    wgId: number;
    kind: UndoKind;
    targetId: number;
    actorId: number;
    snapshot: unknown;
    now: Date;
  },
): void {
  db.prepare(
    `INSERT INTO undo_operations (wg_id, kind, target_id, actor_id, snapshot, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    entry.wgId,
    entry.kind,
    entry.targetId,
    entry.actorId,
    JSON.stringify(entry.snapshot),
    entry.now.toISOString(),
  );
}

/** Der jüngste Vorgang dieser Art zum Ziel, nur innerhalb der WG. */
export function findUndo<T>(
  db: Db,
  wgId: number,
  kind: UndoKind,
  targetId: number,
): UndoOperation<T> | undefined {
  const row = db
    .prepare(
      `SELECT id, actor_id AS actorId, created_at AS createdAt, undone_at AS undoneAt, snapshot
       FROM undo_operations WHERE wg_id = ? AND kind = ? AND target_id = ?
       ORDER BY id DESC LIMIT 1`,
    )
    .get(wgId, kind, targetId) as
    (Omit<UndoOperation<T>, 'snapshot'> & { snapshot: string }) | undefined;
  return row && { ...row, snapshot: JSON.parse(row.snapshot) as T };
}

export function markUndone(db: Db, operationId: number, now: Date): void {
  db.prepare('UPDATE undo_operations SET undone_at = ? WHERE id = ?').run(
    now.toISOString(),
    operationId,
  );
}
