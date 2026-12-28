/** Haushaltsplan (US-F1-1 bis US-F1-5). */
import type { Db } from '../../db/database.js';
import type { Actor } from '../../domain/actor.js';
import { loadAway } from '../../domain/absences.js';
import { leastLoaded } from '../../domain/assignment.js';
import { addDays, dayOf, type Clock } from '../../domain/clock.js';
import { adminOnly, notFound } from '../../domain/errors.js';
import { listMembers, requireMember } from '../../domain/members.js';
import { expireOffersForTask } from '../../domain/offers.js';
import { effectiveDay } from '../../domain/presence.js';
import {
  listTasks,
  openCounts,
  requireTask,
  setAssignee,
  type TaskRecord,
} from '../../domain/tasks.js';
import { listCompletionViews, taskViewer, type TaskView } from '../../domain/taskViews.js';
import {
  assertMayUndo,
  assertStillUndoable,
  findUndo,
  markUndone,
  recordUndo,
  undoUntil,
} from '../../domain/undo.js';
import { completionActions } from './completion.js';

export interface TaskInput {
  title: string;
  intervalDays: number;
  dueDate: string;
  assigneeId?: number;
}

export type TaskPatch = Partial<TaskInput> & { paused?: boolean };

/** Übernimmt nur die änderbaren Felder, nie `id` oder `wgId` aus der Eingabe. */
function patched(before: TaskRecord, patch: TaskPatch): TaskRecord {
  return {
    ...before,
    title: patch.title ?? before.title,
    intervalDays: patch.intervalDays ?? before.intervalDays,
    dueDate: patch.dueDate ?? before.dueDate,
    paused: patch.paused ?? before.paused,
  };
}

export function createHaushaltsplanService(db: Db, deps: Clock) {
  const completions = completionActions(db, deps);
  const todayDay = () => dayOf(deps.now());

  function view(wgId: number, taskId: number): TaskView {
    return taskViewer(db, wgId, todayDay())(requireTask(db, wgId, taskId));
  }

  /** R2 für eine neue oder wiederhergestellte Aufgabe. */
  function autoAssignee(wgId: number, dueDate: string): number {
    const ids = listMembers(db, wgId).map((m) => m.id);
    const counts = openCounts(db, wgId);
    const day = effectiveDay(dueDate, todayDay());
    const away = loadAway(db, wgId, day);
    // Wer die Aufgabe anlegt, ist Mitglied: Es gibt immer eine Person.
    return leastLoaded(ids, (id) => counts.get(id) ?? 0, day, away) as number;
  }

  function chosenAssignee(wgId: number, userId: number): number {
    return requireMember(listMembers(db, wgId), userId).id;
  }

  /** Personenwechsel und Pausieren lassen offene Angebote verfallen (R5). */
  function expiresOffers(before: TaskRecord, after: TaskRecord): boolean {
    return after.assigneeId !== before.assigneeId || (after.paused && !before.paused);
  }

  function save(task: TaskRecord): void {
    db.prepare(
      `UPDATE tasks SET title = ?, interval_days = ?, due_date = ?, assignee_id = ?, paused = ?,
       revision = revision + 1 WHERE id = ?`,
    ).run(
      task.title,
      task.intervalDays,
      task.dueDate,
      task.assigneeId,
      task.paused ? 1 : 0,
      task.id,
    );
  }

  /** Ist die zuständige Person inzwischen ausgetreten, wird nach R2 neu zugeteilt. */
  function reassignIfFormer(wgId: number, taskId: number): void {
    const task = requireTask(db, wgId, taskId);
    if (listMembers(db, wgId).some((m) => m.id === task.assigneeId)) return;
    setAssignee(db, taskId, autoAssignee(wgId, task.dueDate));
  }

  return {
    list(actor: Actor) {
      const day = todayDay();
      const toView = taskViewer(db, actor.wgId, day);
      return { today: day, tasks: listTasks(db, actor.wgId).map(toView) };
    },

    create(actor: Actor, input: TaskInput): TaskView {
      return db.transaction(() => {
        const assigneeId =
          input.assigneeId === undefined
            ? autoAssignee(actor.wgId, input.dueDate)
            : chosenAssignee(actor.wgId, input.assigneeId);
        const id = db
          .prepare(
            `INSERT INTO tasks (wg_id, title, interval_days, due_date, assignee_id, created_at)
             VALUES (?, ?, ?, ?, ?, ?) RETURNING id`,
          )
          .pluck()
          .get(
            actor.wgId,
            input.title,
            input.intervalDays,
            input.dueDate,
            assigneeId,
            deps.now().toISOString(),
          ) as number;
        return view(actor.wgId, id);
      })();
    },

    update(actor: Actor, input: { taskId: number } & TaskPatch): TaskView {
      return db.transaction(() => {
        const { taskId, assigneeId } = input;
        const before = requireTask(db, actor.wgId, taskId);
        const after = patched(before, input);
        if (assigneeId !== undefined) after.assigneeId = chosenAssignee(actor.wgId, assigneeId);
        save(after);
        if (expiresOffers(before, after)) expireOffersForTask(db, taskId, deps.now());
        return view(actor.wgId, taskId);
      })();
    },

    remove(actor: Actor, input: { taskId: number }) {
      return db.transaction(() => {
        requireTask(db, actor.wgId, input.taskId);
        if (actor.role !== 'admin') throw adminOnly();
        const now = deps.now();
        db.prepare('UPDATE tasks SET deleted_at = ?, revision = revision + 1 WHERE id = ?').run(
          now.toISOString(),
          input.taskId,
        );
        expireOffersForTask(db, input.taskId, now);
        recordUndo(db, {
          wgId: actor.wgId,
          kind: 'task_delete',
          targetId: input.taskId,
          actorId: actor.userId,
          snapshot: {},
          now,
        });
        return { undoUntil: undoUntil(now) };
      })();
    },

    restore(actor: Actor, input: { taskId: number }): TaskView {
      return db.transaction(() => {
        const operation = findUndo(db, actor.wgId, 'task_delete', input.taskId);
        if (!operation) throw notFound();
        assertMayUndo(actor, operation.actorId);
        assertStillUndoable(operation, deps.now());
        db.prepare('UPDATE tasks SET deleted_at = NULL, revision = revision + 1 WHERE id = ?').run(
          input.taskId,
        );
        reassignIfFormer(actor.wgId, input.taskId);
        markUndone(db, operation.id, deps.now());
        return view(actor.wgId, input.taskId);
      })();
    },

    complete(actor: Actor, input: { taskId: number; dueDate: string }) {
      return db.transaction(() => {
        const id = completions.complete(actor, input.taskId, input.dueDate);
        const [completion] = listCompletionViews(db, actor.wgId, 1, id);
        return {
          completion: completion!,
          task: view(actor.wgId, input.taskId),
          undoUntil: undoUntil(deps.now()),
        };
      })();
    },

    listCompletions(actor: Actor, input: { limit: number }) {
      return { completions: listCompletionViews(db, actor.wgId, input.limit) };
    },

    undoCompletion(actor: Actor, input: { completionId: number }): TaskView {
      return db.transaction(() => view(actor.wgId, completions.undo(actor, input.completionId)))();
    },

    /** Kennzahlen der Übersicht: eigene Erledigungen (heute und 6 Tage davor) und Aufgaben der WG. */
    getStats(actor: Actor) {
      const count = (sql: string, ...params: unknown[]) =>
        db
          .prepare(sql)
          .pluck()
          .get(...params) as number;
      return {
        doneLast7Days: count(
          `SELECT COUNT(*) FROM completions
           WHERE wg_id = ? AND user_id = ? AND done_on >= ? AND undone_at IS NULL`,
          actor.wgId,
          actor.userId,
          addDays(todayDay(), -6),
        ),
        wgTaskCount: count(
          'SELECT COUNT(*) FROM tasks WHERE wg_id = ? AND deleted_at IS NULL',
          actor.wgId,
        ),
      };
    },
  };
}
