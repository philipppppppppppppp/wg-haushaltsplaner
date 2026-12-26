/** Bedingungen für Angebot und Annahme (US-F2-1, US-F2-2, R4). */
import type { Db } from '../../db/database.js';
import { loadAway } from '../../domain/absences.js';
import { listMembers, requireMember } from '../../domain/members.js';
import { canReceive } from '../../domain/presence.js';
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
  if (task.assigneeId !== fromUserId) {
    throw new AppError(
      409,
      'NICHT_DEINE_AUFGABE',
      'Diese Aufgabe gehört gerade nicht dir. Wähle eine eigene.',
    );
  }
  if (task.paused) {
    throw new AppError(
      409,
      'AUFGABE_PAUSIERT',
      'Diese Aufgabe ist pausiert. Setze sie zuerst fort.',
    );
  }
  if (counterTask && (counterTask.assigneeId !== toUserId || counterTask.paused)) {
    throw new AppError(
      409,
      'GEGENAUFGABE_PASST_NICHT',
      'Die Gegenaufgabe gehört der anderen Person nicht oder ist pausiert. Wähle eine andere.',
    );
  }
}

/** R4: Niemand bekommt eine Aufgabe, der heute oder am Fälligkeitstag weg ist (Q-SA-2). */
export function assertPresent(db: Db, wgId: number, trade: Trade, todayDay: string): void {
  const away = loadAway(db, wgId, todayDay);
  const transfers: [number, TaskRecord | null][] = [
    [trade.toUserId, trade.task],
    [trade.fromUserId, trade.counterTask],
  ];
  for (const [receiver, task] of transfers) {
    if (!task || canReceive(receiver, task.dueDate, todayDay, away)) continue;
    const { name } = requireMember(listMembers(db, wgId), receiver);
    throw new AppError(
      409,
      'PERSON_ABWESEND',
      `${name} ist gerade weg. Wähle eine andere Person oder warte, bis ${name} zurück ist.`,
    );
  }
}
