/** Bedingungen, bevor eine Aufgabe die Person wechselt (Tausch und Duell). */
import type { Db } from '../db/database.js';
import { AppError } from '../lib/errors.js';
import { loadAway } from './absences.js';
import { listMembers, requireMember } from './members.js';
import { canReceive } from './presence.js';
import type { TaskRecord } from './tasks.js';

/** Nur eigene, nicht pausierte Aufgaben lassen sich abgeben oder einsetzen. */
export function assertOwnActiveTask(task: TaskRecord, userId: number): void {
  if (task.assigneeId !== userId) {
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
}

/** R4: Niemand bekommt eine Aufgabe, der heute oder am Fälligkeitstag weg ist (Q-SA-2). */
export function assertMayReceive(
  db: Db,
  wgId: number,
  transfers: readonly (readonly [receiverId: number, task: TaskRecord])[],
  todayDay: string,
): void {
  const away = loadAway(db, wgId, todayDay);
  for (const [receiverId, task] of transfers) {
    if (canReceive(receiverId, task.dueDate, todayDay, away)) continue;
    const { name } = requireMember(listMembers(db, wgId), receiverId);
    throw new AppError(
      409,
      'PERSON_ABWESEND',
      `${name} ist gerade weg. Wähle eine andere Person oder warte, bis ${name} zurück ist.`,
    );
  }
}
