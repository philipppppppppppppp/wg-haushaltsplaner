/*
 * Was die App auf dem Gerät ablegt (laufende Partien, letzter Zahler, Hinweise), gehört zur
 * gelöschten Person. Die Darstellung ist eine Einstellung des Geräts und bleibt.
 */
import { clientKind } from './platform';

const KEEP = 'wg.theme';
export const LAST_PAYER_PREFIX = 'wg-last-payer-';
/*
 * Steuert, was beim Start vorab geladen wird, und sagt anderen Tabs, dass sich die Anmeldung
 * geändert hat. Zufallswert je Anmeldung, ohne Angaben zur Person.
 */
const SIGNED_IN = 'wg-angemeldet';
const EXPORT_FILE = /^wg-planer-daten-.*\.json$/;

function removeKeys(matches: (key: string) => boolean): void {
  try {
    Object.keys(localStorage).filter(matches).forEach((key) => localStorage.removeItem(key));
  } catch {
    // Ohne Speicher (privater Modus) liegt dort auch nichts.
  }
}

/** `renewed`: gerade erst angemeldet oder einer WG beigetreten, also ein neuer Wert. */
export function rememberSignedIn(signedIn: boolean, renewed = false): void {
  try {
    if (!signedIn) localStorage.removeItem(SIGNED_IN);
    else if (renewed || localStorage.getItem(SIGNED_IN) === null) {
      localStorage.setItem(SIGNED_IN, Math.random().toString(36).slice(2));
    }
  } catch {
    // Ohne Speicher wird beim Start nur weniger vorab geladen.
  }
}

/** Meldet, wenn ein anderer Tab an- oder abmeldet. Der eigene Tab löst `storage` nicht aus. */
export function onSignInElsewhere(listener: () => void): () => void {
  const onStorage = ({ key }: StorageEvent) => {
    if (key === SIGNED_IN || key === null) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}

export function wasSignedIn(): boolean {
  try {
    return localStorage.getItem(SIGNED_IN) !== null;
  } catch {
    return false;
  }
}

export function clearLocalTraces(): void {
  removeKeys((key) => key.startsWith('wg') && key !== KEEP);
}

/** Beim Abmelden; Spielstände bleiben, sonst ließe sich eine begonnene Partie neu starten. */
export function clearLastPayer(): void {
  removeKeys((key) => key.startsWith(LAST_PAYER_PREFIX));
}

/** Die native App legt die Datenauskunft im Cache ab; auch Kopien von früher gehen weg. */
export async function clearExportFiles(): Promise<void> {
  if (clientKind() !== 'native') return;
  try {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { files } = await Filesystem.readdir({ path: '', directory: Directory.Cache });
    for (const { name } of files.filter((file) => EXPORT_FILE.test(file.name))) {
      await Filesystem.deleteFile({ path: name, directory: Directory.Cache }).catch(() => {});
    }
  } catch {
    // Aufräumen darf weder das Teilen noch das Abmelden scheitern lassen.
  }
}
