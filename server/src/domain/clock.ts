/** Datum und Zeit. „Heute“ ist der Kalendertag in Europe/Berlin, „jetzt“ kommt injiziert. */

export interface Clock {
  now(): Date;
}

export const WG_TIME_ZONE = 'Europe/Berlin';

const DAY_MS = 86_400_000;

// „en-CA“ formatiert als JJJJ-MM-TT.
const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: WG_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Kalendertag (JJJJ-MM-TT) des Zeitpunkts in der WG-Zeitzone. */
export function dayOf(instant: Date): string {
  return dayFormat.format(instant);
}

export function today(clock: Clock): string {
  return dayOf(clock.now());
}

/** Kalendertage addieren. Rechnet in UTC, deshalb ohne Sprünge bei der Zeitumstellung. */
export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Monate (JJJJ-MM) addieren. */
export function addMonths(month: string, months: number): string {
  const [year, number] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(year, number - 1 + months, 1)).toISOString().slice(0, 7);
}
