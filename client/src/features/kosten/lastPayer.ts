/* Wer zuletzt gezahlt hat, ist beim nächsten Mal vorausgewählt (je WG auf diesem Gerät). */
import type { Id } from '../../api/types';

const key = (wgId: Id) => `wg-last-payer-${wgId}`;

export function lastPayer(wgId: Id): Id | null {
  try {
    return Number(localStorage.getItem(key(wgId))) || null;
  } catch {
    return null;
  }
}

export function rememberPayer(wgId: Id, payerId: Id): void {
  try {
    localStorage.setItem(key(wgId), String(payerId));
  } catch {
    // Ohne Speicher (privater Modus) bleibt die Vorauswahl „Ich“.
  }
}
