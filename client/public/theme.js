// Setzt die gespeicherte Darstellung vor dem ersten Bild, damit nichts aufblitzt (AK-M-2a).
// Eigene Datei statt Inline-Skript: die Content-Security-Policy erlaubt nur script-src 'self'.
// Schlüssel und Werte wie in src/lib/theme.ts.
try {
  var theme = globalThis.localStorage.getItem('wg.theme');
  if (theme === 'light' || theme === 'dark') globalThis.document.documentElement.dataset.theme = theme;
} catch {
  // Ohne Speicher gilt die Einstellung des Geräts.
}

// Lädt das Programm nicht, bliebe „WG-Planer startet …“ für immer stehen.
globalThis.addEventListener(
  'error',
  ({ target }) => {
    var page = globalThis.document;
    var box = target.type === 'module' && page.querySelector('#root > .wg-state');
    if (!box) return;
    var text = page.createElement('p');
    text.setAttribute('role', 'alert');
    text.textContent = 'WG-Planer konnte nicht laden.';
    var again = page.createElement('a');
    again.className = 'wg-link';
    again.href = '';
    again.textContent = 'Neu laden';
    box.replaceChildren(text, again);
  },
  true,
);
