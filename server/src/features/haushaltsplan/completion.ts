/** Abhaken mit Rotation (R1, R5) und dessen Rücknahme (R10). */
import type { Db } from '../../db/database.js';
import type { Actor } from '../../domain/actor.js';
import { loadAway } from '../../domain/absences.js';
import { nextInRotation } from '../../domain/assignment.js';
import { addDays, dayOf, type Clock } from '../../domain/clock.js';
import { notFound, undoImpossible } from '../../domain/errors.js';
import { listMembers } from '../../domain/members.js';
import { expireOffersForTask, reviveOffers } from '../../domain/offers.js';
import { requireTask, type TaskRecord } from '../../domain/tasks.js';
import {
  assertMayUndo,
  assertStillUndoable,
  findUndo,
  markUndone,
  recordUndo,
} from '../../domain/undo.js';
import { AppError } from '../../lib/errors.js';

interface CompletionSnapshot {
  taskId: number;
  dueDate: string;
  assigneeId: number;
  /** Revision der Aufgabe direkt nach dem Abhaken. */
  revision: number;
  expiredSwapIds: number[];
}

const changed = () =>
  new AppError(
    409,
    'AUFGABE_VERAENDERT',
    'Die Aufgabe hat sich inzwischen geändert. Lade die Seite neu.',
  );

/** Reihenfolge laut Konventionen: zuständig, pausiert, angezeigte Fälligkeit. */
function assertMayComplete(actor: Actor, task: TaskRecord, shownDueDate: string): void {
  if (task.assigneeId !== actor.userId) {
    throw new AppError(
      403,
      'NICHT_ZUSTAENDIG',
      'Nur die zuständige Person kann diese Aufgabe abhaken. Lade die Seite neu.',
    );
  }
  if (task.paused) {
    throw new AppError(
      409,
      'AUFGABE_PAUSIERT',
      'Diese Aufgabe ist pausiert. Setze sie zuerst fort.',
    );
  }
  if (task.dueDate !== shownDueDate) throw changed();
}

export function completionActions(db: Db, clock: Clock) {
  /** Ein-Personen-WG (AK-F1-3d): Bleibt die Fälligkeit gleich, zählt nur ein Eintrag je Tag. */
  function assertNotDoubleTap(task: TaskRecord, nextDue: string, todayDay: string): void {
    const doneToday = db
      .prepare('SELECT 1 FROM completions WHERE task_id = ? AND done_on = ? AND undone_at IS NULL')
      .get(task.id, todayDay);
    if (task.dueDate === nextDue && doneToday) throw changed();
  }

  function rotate(task: TaskRecord, nextDue: string): number {
    const ids = listMembers(db, task.wgId).map((m) => m.id);
    const away = loadAway(db, task.wgId, nextDue);
    const next = nextInRotation(ids, task.assigneeId, nextDue, away);
    return db
      .prepare(
        `UPDATE tasks SET due_date = ?, assignee_id = ?, revision = revision + 1
         WHERE id = ? RETURNING revision`,
      )
      .pluck()
      .get(nextDue, next, task.id) as number;
  }

  return {
    /** Muss in einer Transaktion laufen. Liefert die ID des Erledigt-Eintrags. */
    complete(actor: Actor, taskId: number, shownDueDate: string): number {
      const now = clock.now();
      const task = requireTask(db, actor.wgId, taskId);
      assertMayComplete(actor, task, shownDueDate);
      const todayDay = dayOf(now);
      const nextDue = addDays(todayDay, task.intervalDays);
      assertNotDoubleTap(task, nextDue, todayDay);
      const completionId = db
        .prepare(
          `INSERT INTO completions (wg_id, task_id, title, user_id, done_on, created_at)
           VALUES (?, ?, ?, ?, ?, ?) RETURNING id`,
        )
        .pluck()
        .get(actor.wgId, task.id, task.title, actor.userId, todayDay, now.toISOString()) as number;
      const snapshot: CompletionSnapshot = {
        taskId: task.id,
        dueDate: task.dueDate,
        assigneeId: task.assigneeId,
        revision: rotate(task, nextDue),
        expiredSwapIds: expireOffersForTask(db, task.id, now),
      };
      recordUndo(db, {
        wgId: actor.wgId,
        kind: 'task_complete',
        targetId: completionId,
        actorId: actor.userId,
        snapshot,
        now,
      });
      return completionId;
    },

    /** Muss in einer Transaktion laufen. Liefert die ID der Aufgabe. */
    undo(actor: Actor, completionId: number): number {
      const exists = db
        .prepare('SELECT 1 FROM completions WHERE id = ? AND wg_id = ?')
        .get(completionId, actor.wgId);
      if (!exists) throw notFound();
      const operation = findUndo<CompletionSnapshot>(db, actor.wgId, 'task_complete', completionId);
      if (!operation) throw undoImpossible();
      assertMayUndo(actor, operation.actorId);
      const now = clock.now();
      assertStillUndoable(operation, now);
      const { taskId, dueDate, assigneeId, revision, expiredSwapIds } = operation.snapshot;
      const stillMember = listMembers(db, actor.wgId).some((m) => m.id === assigneeId);
      const assigneeNow = db
        .prepare('SELECT assignee_id FROM tasks WHERE id = ?')
        .pluck()
        .get(taskId);
      const restored = db
        .prepare(
          `UPDATE tasks SET due_date = ?, assignee_id = ?, revision = revision + 1
           WHERE id = ? AND revision = ? AND deleted_at IS NULL`,
        )
        .run(dueDate, assigneeId, taskId, revision);
      // Wirft die Transaktion zurück, falls die Person nicht mehr dabei ist.
      if (!stillMember || restored.changes === 0) throw undoImpossible();
      // R5: Angebote, die seit dem Abhaken mit der neuen Zuteilung entstanden sind, verfallen.
      if (assigneeNow !== assigneeId) expireOffersForTask(db, taskId, now);
      reviveOffers(db, expiredSwapIds);
      db.prepare('UPDATE completions SET undone_at = ? WHERE id = ?').run(
        now.toISOString(),
        completionId,
      );
      markUndone(db, operation.id, now);
      return taskId;
    },
  };
}
