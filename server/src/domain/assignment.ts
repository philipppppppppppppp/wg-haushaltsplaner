/**
 * Rotation (R1) und automatische Zuteilung (R2, R3) als reine Funktionen.
 * `memberIds` ist immer in Mitgliederreihenfolge (Beitritt aufsteigend).
 */
import { effectiveDay, type IsAway } from './presence.js';

/** Die Personen nach `current` im Kreis, `current` selbst zuletzt. */
function cycleAfter(memberIds: readonly number[], current: number): number[] {
  const start = memberIds.indexOf(current) + 1;
  return [...memberIds.slice(start), ...memberIds.slice(0, start)];
}

/** R1: nächste anwesende Person; sind alle weg, die regulär nächste. */
export function nextInRotation(
  memberIds: readonly number[],
  current: number,
  dueDate: string,
  isAway: IsAway,
): number {
  const order = cycleAfter(memberIds, current);
  return order.find((id) => !isAway(id, dueDate)) ?? order[0] ?? current;
}

/** Bis zu `max` folgende Personen für „Danach: …“. */
export function upcomingAfter(memberIds: readonly number[], current: number, max = 3): number[] {
  return cycleAfter(memberIds, current)
    .filter((id) => id !== current)
    .slice(0, max);
}

/**
 * R2: wer am wenigsten offene Aufgaben hat, bei Gleichstand die frühere Person.
 * `day` ist der Fälligkeitstag nach `effectiveDay`. Ist niemand da, gilt die Regel für alle.
 * Ohne Kandidaten: undefined.
 */
export function leastLoaded(
  candidates: readonly number[],
  openCount: (userId: number) => number,
  day: string,
  isAway: IsAway,
): number | undefined {
  const present = candidates.filter((id) => !isAway(id, day));
  const pool = present.length > 0 ? present : candidates;
  let best: number | undefined;
  for (const id of pool) {
    if (best === undefined || openCount(id) < openCount(best)) best = id;
  }
  return best;
}

export interface MovableTask {
  id: number;
  dueDate: string;
  paused: boolean;
}

/**
 * Verteilt Aufgaben nacheinander (Reihenfolge wie übergeben, also nach Anlegen) nach R2 und
 * zählt nach jeder Zuteilung neu. `openCounts` enthält die offenen Aufgaben vor der Verteilung.
 */
export function distribute(
  tasks: readonly MovableTask[],
  candidates: readonly number[],
  openCounts: ReadonlyMap<number, number>,
  isAway: IsAway,
  todayDay: string,
): Map<number, number> {
  const counts = new Map(openCounts);
  const result = new Map<number, number>();
  for (const task of tasks) {
    const day = effectiveDay(task.dueDate, todayDay);
    const next = leastLoaded(candidates, (id) => counts.get(id) ?? 0, day, isAway);
    if (next === undefined) continue;
    result.set(task.id, next);
    if (!task.paused) counts.set(next, (counts.get(next) ?? 0) + 1);
  }
  return result;
}
