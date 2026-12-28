/** Steuer-, Richtungs- und unsichtbare Zeichen: Damit sähe eine Adresse wie eine andere aus. */
export const HIDDEN_IN_EMAIL = /[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]/u;

/**
 * Einheitliche Schreibweise vor jedem Speichern, Suchen und Zählen (Login-Konzept Abschnitt 1).
 * COLLATE NOCASE in SQLite wirkt nur auf ASCII, deshalb wird hier auch „Ä“ klein geschrieben.
 */
export function normalizeEmail(email: string): string {
  return email.trim().normalize('NFC').toLowerCase();
}
