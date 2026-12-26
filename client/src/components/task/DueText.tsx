import type { IsoDate } from '../../api/types';
import { daysBetween, dueLabel, formatShortDate } from '../../lib/format';

function toneClass(days: number): string {
  if (days < 0) return 'wg-due wg-due--over';
  return days === 0 ? 'wg-due wg-due--today' : 'wg-due';
}

/** „seit 2 Tagen fällig · Do., 24.12.“: Der Text trägt die Bedeutung, nicht die Farbe. */
export function DueText({ dueDate, today }: { dueDate: IsoDate; today: IsoDate }) {
  const days = daysBetween(today, dueDate);
  return (
    <>
      <span className={toneClass(days)}>{dueLabel(dueDate, today)}</span>
      {Math.abs(days) > 1 && days < 7 && ` · ${formatShortDate(dueDate)}`}
    </>
  );
}
