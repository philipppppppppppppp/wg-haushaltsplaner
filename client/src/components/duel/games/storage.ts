/*
 * Laufende Partien im localStorage: Ein geschlossenes Fenster führt nicht zum Neustart.
 * Schlüssel je Startlage (Herausfordern) oder je Duell (Annehmen).
 */
export interface SavedGame {
  log: string;
  score: number;
  /** Beendet: Es wird nicht weitergespielt, nur noch abgeschickt. */
  done: boolean;
}

const PREFIX = 'wg-spiel:';

export const runKey = (runId: number) => `run-${runId}`;
export const duelKey = (duelId: number) => `duel-${duelId}`;

export function loadGame(key: string): SavedGame | null {
  try {
    const value = JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null') as SavedGame | null;
    return typeof value?.log === 'string' ? value : null;
  } catch {
    return null;
  }
}

export function saveGame(key: string, game: SavedGame): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(game));
  } catch {
    // Voller oder gesperrter Speicher: Die Partie läuft weiter, nur ohne Fortsetzen.
  }
}

export function clearGame(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // Ohne Speicher gibt es nichts aufzuräumen.
  }
}
