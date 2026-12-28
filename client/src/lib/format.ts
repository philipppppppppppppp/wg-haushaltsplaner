/** „Samstag, 26. Dezember“ für ein Datum vom Server (JJJJ-MM-TT). */
export function formatLongDate(isoDate: string): string {
  return new Intl.DateTimeFormat('de-DE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** Außerhalb davon nimmt der Server keine Datumsangabe an. */
export const DATE_MIN = '2000-01-01';
export const DATE_MAX = '2099-12-31';

const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const DAY_MS = 86_400_000;

const toUtc = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`);
const pad = (value: number) => String(value).padStart(2, '0');

/** Ganze Tage von `from` bis `to`; negativ, wenn `to` davor liegt. */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / DAY_MS);
}

/** „Sa., 02.01.“ */
export function formatShortDate(isoDate: string): string {
  const date = toUtc(isoDate);
  return `${WEEKDAYS[date.getUTCDay()]}., ${pad(date.getUTCDate())}.${pad(date.getUTCMonth() + 1)}.`;
}

/** Nach Kalendertagen verschoben. */
export function addDays(isoDate: string, days: number): string {
  return new Date(toUtc(isoDate).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

/** 0 ist Sonntag, 6 Samstag. */
export function weekday(isoDate: string): number {
  return toUtc(isoDate).getUTCDay();
}

/**
 * „Sa., 02.01. bis So., 03.01.“; ein einzelner Tag steht nur einmal. Liegt ein Ende nicht im Jahr
 * von `today`, stehen beide mit Jahr da.
 */
export function formatRange(from: string, to: string, today: string): string {
  const year = today.slice(0, 4);
  const long = !from.startsWith(year) || !to.startsWith(year);
  const day = (date: string) => `${formatShortDate(date)}${long ? date.slice(0, 4) : ''}`;
  return from === to ? day(from) : `${day(from)} bis ${day(to)}`;
}

/** Kalendertag eines Zeitpunkts in der Zeitzone der WG. */
export function localDate(instant: string): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date(instant));
}

const NEAR_DAYS: Partial<Record<number, string>> = { [-1]: 'gestern', 0: 'heute', 1: 'morgen' };

/** „heute“, „gestern“, „vor 3 Tagen“, „in 2 Tagen“ */
export function relativeDay(isoDate: string, today: string): string {
  const days = daysBetween(today, isoDate);
  return NEAR_DAYS[days] ?? (days < 0 ? `vor ${-days} Tagen` : `in ${days} Tagen`);
}

/** Fälligkeit einer Aufgabe (AK-F1-2a). */
export function dueLabel(dueDate: string, today: string): string {
  const days = daysBetween(today, dueDate);
  if (days === 0) return 'heute';
  if (days === 1) return 'morgen';
  if (days === -1) return 'seit gestern fällig';
  if (days < 0) return `seit ${-days} Tagen fällig`;
  return days < 7 ? `in ${days} Tagen` : formatShortDate(dueDate);
}

export const INTERVALS = [
  [1, 'täglich'],
  [2, 'alle 2 Tage'],
  [3, 'alle 3 Tage'],
  [7, 'wöchentlich'],
  [14, 'alle 2 Wochen'],
  [30, 'monatlich'],
] as const;

export function intervalLabel(days: number): string {
  return INTERVALS.find(([value]) => value === days)?.[1] ?? `alle ${days} Tage`;
}

const MONTHS = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
];
const SHORT_MONTHS = [
  'Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni',
  'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.',
];

/** „Dezember“ für „2026-12“. */
export function monthName(month: string): string {
  return MONTHS[Number(month.slice(5, 7)) - 1] ?? month;
}

/** „Dez.“ für „2026-12“. */
export function shortMonthName(month: string): string {
  return SHORT_MONTHS[Number(month.slice(5, 7)) - 1] ?? month;
}
