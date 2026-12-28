/* Schnellwahl im Dialog. „Heute“ kommt vom Server (Europe/Berlin), nicht vom Gerät. */
import { addDays, weekday } from '../../lib/format';

export interface Range {
  from: string;
  to: string;
}

const SATURDAY = 6;
const SUNDAY = 0;

/** Am Sonntag ist von diesem Wochenende nur noch der Sonntag übrig. */
export function thisWeekend(today: string): Range {
  const day = weekday(today);
  if (day === SUNDAY) return { from: today, to: today };
  const saturday = addDays(today, SATURDAY - day);
  return { from: saturday, to: addDays(saturday, 1) };
}

/** Montag bis Sonntag der folgenden Woche. */
export function nextWeek(today: string): Range {
  const monday = addDays(today, 7 - ((weekday(today) + 6) % 7));
  return { from: monday, to: addDays(monday, 6) };
}
