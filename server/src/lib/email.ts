/**
 * Einheitliche Schreibweise vor jedem Speichern, Suchen und Zählen (Login-Konzept Abschnitt 1).
 * COLLATE NOCASE in SQLite wirkt nur auf ASCII, deshalb wird hier auch „Ä“ klein geschrieben.
 */
export function normalizeEmail(email: string): string {
  return email.trim().normalize('NFC').toLowerCase();
}
