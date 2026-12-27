/** Bedingungen für Angebot und Annahme (US-F2-1, US-F2-2, R4). */
import type { Db } from '../../db/database.js';
import { assertMayReceive, assertOwnActiveTask } from '../../domain/handover.js';
import type { TaskRecord } from '../../domain/tasks.js';
import { AppError } from '../../lib/errors.js';

export interface Trade {
  fromUserId: number;
  toUserId: number;
  task: TaskRecord;
  counterTask: TaskRecord | null;
}

/** AK-F2-1b: eigene, aktive Aufgabe gegen eine aktive Aufgabe der anderen Person. */
export function assertTradable(trade: Trade): void {
  const { fromUserId, toUserId, task, counterTask } = trade;
  if (fromUserId === toUserId) {
    const message = 'Wähle eine andere Person als dich selbst.';
    throw new AppError(400, 'UNGUELTIGE_EINGABE', 'Bitte prüfe deine Eingaben.', {
      toUserId: message,
    });
  }
  assertOwnActiveTask(task, fromUserId);
  if (counterTask && (counterTask.assigneeId !== toUserId || counterTask.paused)) {
    throw new AppError(
      409,
      'GEGENAUFGABE_PASST_NICHT',
      'Die Gegenaufgabe gehört der anderen Person nicht oder ist pausiert. Wähle eine andere.',
    );
  }
}

/** R4 für beide Richtungen: die Aufgabe und gegebenenfalls die Gegenaufgabe. */
export function assertPresent(db: Db, wgId: number, trade: Trade, todayDay: string): void {
  const { fromUserId, toUserId, task, counterTask } = trade;
  const transfers: [number, TaskRecord][] = [[toUserId, task]];
  if (counterTask) transfers.push([fromUserId, counterTask]);
  assertMayReceive(db, wgId, transfers, todayDay);
}
