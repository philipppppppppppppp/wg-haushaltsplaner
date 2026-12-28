// Berechnet die Kontraste (WCAG 2.2) aus den Farb-Tokens und schreibt docs/design/kontraste.md.
// Aufruf im Repo-Verzeichnis: node docs/design/kontrast.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const css = readFileSync(new URL('../../client/src/styles/tokens.css', import.meta.url), 'utf8');

// Farben je Modus [hell, dunkel]: light-dark(), Verweise mit var() und die Abdunklung in rgb().
const tokens = {};
for (const m of css.matchAll(/--wg-([\w-]+):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/g))
  tokens[m[1]] = [m[2], m[3]];
for (const m of css.matchAll(/--wg-([\w-]+):\s*var\(--wg-([\w-]+)\);/g))
  if (tokens[m[2]]) tokens[m[1]] = tokens[m[2]];

const shade = (name) => {
  const m = css.match(new RegExp(`--wg-shade-${name}:\\s*rgb\\((\\d+) (\\d+) (\\d+) / ([\\d.]+)\\)`));
  if (!m) throw new Error(`Token fehlt: shade-${name}`);
  return { rgb: [1, 2, 3].map((i) => Number(m[i])), alpha: Number(m[4]) };
};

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
/** Abdunklung über einem weißen Bildpunkt: heller kann das Foto nirgends sein. */
const onPhoto = (name) => () => mix(shade(name).rgb, [255, 255, 255], shade(name).alpha);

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
each('Nebentext muted', 'muted', surfaces, 4.5);
add('Primärknopf', 'on-primary', 'primary', 4.5);
add('Primärknopf (Hover)', 'on-primary', 'primary-hover', 4.5);
add('Heller Knopf', 'ink', 'primary-soft', 4.5);
add('Filter aktiv, Toast, Apple-Knopf', 'bg', 'ink', 4.5);
add('Rückgängig im Toast', 'toast-action', 'ink', 4.5);
each('Signal: überfällig, Duell-Etikett', 'signal', surfaces, 4.5);
add('Zähler', 'on-signal', 'signal', 4.5);
add('Duell: gewählter Zug', 'accent', 'accent-soft', 3);
each('Positiv', 'ok', [...surfaces, 'ok-soft'], 4.5);
each('Negativ / Fehler', 'bad', [...surfaces, 'bad-soft'], 4.5);
add('Warnung', 'warn', 'warn-soft', 4.5);
add('Haken im erledigten Kreis', 'bg', 'ok', 3);
each('Rand von Feld, Umrissknopf und Kreis zum Abhaken', 'line-strong', surfaces, 3);
each('Fokusrahmen', 'focus', surfaces, 3);
add('Gewählte Säule auf der Fläche', 'ink', 'surface-2', 3);
add('Balken auf der Spur', 'ink', 'line', 3);
add('Saldo-Balken plus auf der Spur', 'ok', 'line', 3);
add('Saldo-Balken minus auf der Spur', 'bad', 'line', 3);
add('Abwesend-Streifen', 'line-strong', 'surface-2', 3);
for (const n of [1, 2, 3, 4, 5, 6, 'former'])
  add(`Initiale auf Personenfarbe ${n}`, 'on-member', `member-${n}`, 4.5);

add('Foto: WG-Name und Knopf oben', 'on-hero', onPhoto('top'), 4.5);
add('Foto: Gruß, Zahlen, Satz zur App', 'on-hero', onPhoto('text'), 4.5);
add('Foto: Überschrift (große Schrift)', 'on-hero', onPhoto('large'), 3);
add('Foto: Fokusrahmen', 'on-hero', onPhoto('large'), 3);
add('Fläche unter dem Foto, solange es lädt', 'on-hero', 'hero', 4.5);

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

## Schrift über dem Foto

Die Zeilen „Foto: …“ rechnen die Abdunklung über einem rein weißen Bildpunkt. Sie gelten damit für jedes Foto. Im Dunkeln liegt zusätzlich eine zweite Abdunklung über dem ganzen Bild, dort sind die Werte höher.

Nachgemessen am 28.12.2026 an Bildschirmfotos mit unsichtbarem Text (hellster Bildpunkt hinter jedem Textblock gegen Weiß), Breiten 320, 390, 820 und 1440 px, hell und dunkel:

| Stelle | Kleinster Messwert | Mindestens |
|---|---|---|
| Überschrift auf „Mein Plan“ und „Anmelden“ | 3,60 | 3,00 |
| Gruß, Satz und Zahlen | 5,35 | 4,50 |
| WG-Name oben (Handy) | 5,27 | 4,50 |

Nicht bewertet (von WCAG ausgenommen): deaktivierte Knöpfe (45 % Deckkraft), Trennlinien (\`line\`), die nicht gewählten Säulen und die Spuren der Balken (der Wert steht als Text daneben) sowie reine Zierde (Initialen auf dem Foto, Personenfarben neben ausgeschriebenen Namen, Schatten).
`,
);
console.log(`${rows.length} Paare, ${failed.length} Verstöße`);
for (const r of failed) console.log(r.use, r.values.map(nr).join(' / '), 'min', r.min);
if (failed.length) process.exitCode = 1;
