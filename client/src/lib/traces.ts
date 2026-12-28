/*
 * Was die App auf dem Gerät ablegt (laufende Partien, letzter Zahler, Hinweise), gehört zur
 * gelöschten Person. Die Darstellung ist eine Einstellung des Geräts und bleibt.
 */
const KEEP = 'wg.theme';

export function clearLocalTraces(): void {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('wg') && key !== KEEP) localStorage.removeItem(key);
    }
  } catch {
    // Ohne Speicher (privater Modus) liegt dort auch nichts.
  }
}
