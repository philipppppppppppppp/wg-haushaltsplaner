import type { IsoDate } from '../../api/types';
import { daysBetween, dueLabel, formatShortDate } from '../../lib/format';

function toneClass(days: number): string {
  if (days < 0) return 'wg-due wg-due--over';
  return days === 0 ? 'wg-due wg-due--today' : 'wg-due';
}

interface Props {
  dueDate: IsoDate;
  today: IsoDate;
  /** Weitere Angabe derselben Zeile, etwa der Rhythmus. */
  then?: string;
}

/**
 * „seit 2 Tagen fällig, Do., 24.12.“: Der Text trägt die Bedeutung, nicht die Farbe.
 * Nach dem Schildchen bei Überfälligem wird das Komma nur vorgelesen.
 */
export function DueText({ dueDate, today, then }: Props) {
  const days = daysBetween(today, dueDate);
  const date = Math.abs(days) > 1 && days < 7 ? formatShortDate(dueDate) : undefined;
  const rest = [date, then].filter(Boolean).join(', ');
  return (
    <>
      <span className={toneClass(days)}>{dueLabel(dueDate, today)}</span>
      {rest !== '' && (
        <>
          {days < 0 ? <span className="wg-sr-only">,</span> : ','} {rest}
        </>
      )}
    </>
  );
}
