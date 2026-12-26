// Setzt die gespeicherte Darstellung vor dem ersten Bild, damit nichts aufblitzt (AK-M-2a).
// Eigene Datei statt Inline-Skript: die Content-Security-Policy erlaubt nur script-src 'self'.
// Schlüssel und Werte wie in src/lib/theme.ts.
try {
  var theme = globalThis.localStorage.getItem('wg.theme');
  if (theme === 'light' || theme === 'dark') globalThis.document.documentElement.dataset.theme = theme;
} catch {
  // Ohne Speicher gilt die Einstellung des Geräts.
}
