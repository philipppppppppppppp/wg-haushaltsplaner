/*
 * Solange eine Seite nur den letzten Stand zeigt, darf aus ihren Zeilen nichts geöffnet oder
 * ausgelöst werden: Ein Dialog übernähme alte Werte und überschriebe beim Speichern die neuen.
 * Der Klick wartet auf die laufende Antwort und wird nachgeholt, wenn die Zeile gleich geblieben
 * ist. Sonst sieht man erst, was sich geändert hat, und tippt neu.
 */

const ROW = 'li, .wg-checkout';
/** Nur Knöpfe in Zeilen; Filter, Navigation und „Neu“ reagieren sofort. */
const ROW_BUTTON = `#inhalt :is(${ROW}) button`;

let waiting = 0;
let held: { button: HTMLButtonElement; shown: string } | null = null;

const rowText = (button: Element) => button.closest(ROW)?.textContent ?? '';

function hold(event: Event): void {
  const button = (event.target as Element).closest<HTMLButtonElement>(ROW_BUTTON);
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();
  held = { button, shown: rowText(button) };
}

function replay(): void {
  const last = held;
  held = null;
  if (last?.button.isConnected && rowText(last.button) === last.shown) last.button.click();
}

/** Nach „Erneut versuchen“ soll kein alter Klick überraschend etwas öffnen. */
export function dropHeldClick(): void {
  held = null;
}

/** Gibt die Freigabe zurück. Erst wenn niemand mehr wartet, wird nachgeholt. */
export function holdRowClicks(): () => void {
  if (waiting++ === 0) document.addEventListener('click', hold, true);
  return () => {
    if (--waiting > 0) return;
    document.removeEventListener('click', hold, true);
    // Erst nach dem Zeichnen: Die Knöpfe tragen dann die neuen Werte.
    setTimeout(replay, 0);
  };
}
