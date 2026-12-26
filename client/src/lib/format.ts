/** „Samstag, 26. Dezember“ für ein Datum vom Server (JJJJ-MM-TT). */
export function formatLongDate(isoDate: string): string {
  return new Intl.DateTimeFormat('de-DE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`));
}
