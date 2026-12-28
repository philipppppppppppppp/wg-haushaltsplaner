/** Anwesenheit (reine Funktionen). Beide Grenzen einer Abwesenheit zählen. */

export interface AbsenceRange {
  userId: number;
  from: string;
  to: string;
}

/** Ist die Person an diesem Tag weg? Überlappende Abwesenheiten wirken als Vereinigung. */
export type IsAway = (userId: number, day: string) => boolean;

export function awayChecker(absences: readonly AbsenceRange[]): IsAway {
  return (userId, day) => absences.some((a) => a.userId === userId && a.from <= day && day <= a.to);
}

/** Der „Fälligkeitstag“ für Zuteilung und Tausch: Überfälliges ist heute fällig (R2, R4). */
export function effectiveDay(dueDate: string, todayDay: string): string {
  return dueDate > todayDay ? dueDate : todayDay;
}

/** R4: Wer heute oder am Tag max(heute, Fälligkeit) weg ist, bekommt die Aufgabe nicht. */
export function canReceive(
  userId: number,
  dueDate: string,
  todayDay: string,
  isAway: IsAway,
): boolean {
  return !isAway(userId, todayDay) && !isAway(userId, effectiveDay(dueDate, todayDay));
}
