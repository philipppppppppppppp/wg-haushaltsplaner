// Berechnet die Kontraste (WCAG 2.2) aus den Farb-Tokens und schreibt docs/design/kontraste.md.
// Aufruf im Repo-Verzeichnis: node docs/design/kontrast.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const css = readFileSync(new URL('../../client/src/styles/tokens.css', import.meta.url), 'utf8');
const tokens = {};
for (const m of css.matchAll(/--wg-([\w-]+):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/g))
  tokens[m[1]] = [m[2], m[3]];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, share) => a.map((v, i) => v * share + b[i] * (1 - share));
const lum = (c) =>
  c
    .map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const color = (name, mode) => {
  if (!tokens[name]) throw new Error(`Token fehlt: ${name}`);
  return rgb(tokens[name][mode]);
};
const plain = (name) => (mode) => color(name, mode);
const blend = (a, b, share) => (mode) => mix(color(a, mode), color(b, mode), share);
const white = () => [255, 255, 255];

const rows = [];
const add = (use, fg, bg, min) => {
  const f = typeof fg === 'string' ? plain(fg) : fg;
  const b = typeof bg === 'string' ? plain(bg) : bg;
  rows.push({ use, min, values: [0, 1].map((mode) => ratio(f(mode), b(mode))) });
};
const each = (use, fg, backgrounds, min) =>
  backgrounds.forEach((bg) => add(`${use} auf ${bg}`, fg, bg, min));

const surfaces = ['bg', 'surface', 'surface-2'];
each('Text ink', 'ink', [...surfaces, 'surface-raised', 'primary-soft'], 4.5);
each('Nebentext muted', 'muted', [...surfaces, 'primary-soft'], 4.5);
each('Link und Knopftext primary', 'primary', [...surfaces, 'primary-soft'], 4.5);
add('Primärknopf, aktiver Tab, erledigter Haken', 'on-primary', 'primary', 4.5);
add('Primärknopf (Hover)', 'on-primary', 'primary-hover', 4.5);
add('on-accent auf accent', 'on-accent', 'accent', 4.5);
add('Klingelgelb: Anfrage, Zähler, überfällig, Duell-Knopf', 'on-bell', 'bell', 4.5);
add('Gefüllter Knopf in der Anfrage', white, 'on-bell', 4.5);
add('Apple-Knopf, Filter aktiv, Toast', 'bg', 'ink', 4.5);
add('Rückgängig im Toast', 'toast-action', 'ink', 4.5);
each('Akzent als Text', 'accent', [...surfaces, 'accent-soft'], 4.5);
each('Positiv', 'ok', [...surfaces, 'ok-soft', 'primary-soft'], 4.5);
each('Negativ / Fehler', 'bad', [...surfaces, 'bad-soft', 'primary-soft'], 4.5);
add('Warnhinweis', 'warn', 'warn-soft', 4.5);
add('Leiste, Kopfzeile, Anmeldefläche', 'on-hero', 'hero', 4.5);
add('Leiste: Zeile unter der Maus', 'on-hero', blend('on-hero', 'hero', 0.1), 4.5);
add('Leiste: aktive Zeile, heller Knopf im Seitenkopf', 'hero', 'on-hero', 4.5);
add('Klingelgelb auf der Leiste', 'bell', 'hero', 3);
each('Rand von Feld, Knopf und Klingelknopf', 'line-strong', surfaces, 3);
add(
  'Rand des Umrissknopfs im Seitenkopf (Handy)',
  blend('on-hero', 'hero', 0.6),
  'hero',
  3,
);
each('Fokusrahmen', 'focus', surfaces, 3);
add('Fokusrahmen auf der Leiste', 'on-hero', 'hero', 3);
add('Fokusrahmen in der Anfrage', 'on-bell', 'bell', 3);
add('Markierte Auswahl', 'primary', 'primary-soft', 3);
add('Abwesend-Streifen', 'line-strong', 'surface-2', 3);
each('Säule (nicht gewählt)', 'bar', ['surface'], 3);
each('Balken primary', 'primary', ['surface-2'], 3);
each('Balken Saldo plus', 'ok', ['surface-2'], 3);
each('Balken Saldo minus', 'bad', ['surface-2'], 3);
for (const n of [1, 2, 3, 4, 5, 6, 'former'])
  add(`Initiale auf Namensschild ${n}`, 'on-member', `member-${n}`, 4.5);

const failed = rows.filter((r) => r.values.some((v) => v < r.min));
const nr = (v) => v.toFixed(2).replace('.', ',');
const table = rows
  .map(
    (r) =>
      `| ${r.use} | ${nr(r.values[0])} | ${nr(r.values[1])} | ${nr(r.min)} | ${failed.includes(r) ? 'NEIN' : 'ja'} |`,
  )
  .join('\n');
writeFileSync(
  new URL('kontraste.md', import.meta.url),
  `# Kontraste (WCAG 2.2 AA)

Erzeugt von \`node docs/design/kontrast.mjs\` aus \`client/src/styles/tokens.css\`. Nicht von Hand ändern.

Mindestwerte: Text 4,5:1; große Schrift, Ränder von Bedienelementen und grafische Zeichen 3:1.

**Ergebnis: ${rows.length} Paare je Modus, ${failed.length} unter dem Mindestwert.**

| Paar | Hell | Dunkel | Mindestens | Erfüllt |
|---|---|---|---|---|
${table}

Nicht bewertet (von WCAG ausgenommen): deaktivierte Knöpfe (45 % Deckkraft), Trennlinien (\`line\`) sowie reine Zierde (Klingelbrett neben der Überschrift und auf der Anmeldung, Namensschild-Farben neben ausgeschriebenen Namen, Schatten).
`,
);
console.log(`${rows.length} Paare, ${failed.length} Verstöße`);
for (const r of failed) console.log(r.use, r.values.map(nr).join(' / '), 'min', r.min);
if (failed.length) process.exitCode = 1;
