/*
 * Q-FE-2: Jedes Akzeptanzkriterium (AK-ID) aus den User Stories braucht einen Test oder eine
 * begründete Lücke. Gezählt werden IDs in Testnamen und in Kommentaren innerhalb eines Tests;
 * Kopfkommentare einer Datei zählen nicht. Begründete Lücken stehen in docs/qa/testfaelle.md in
 * der Zeile der ID mit „Lücke:“.
 *
 *   node scripts/pruefe-testfaelle.mjs           prüft und endet bei Fehlern mit Code 1
 *   node scripts/pruefe-testfaelle.mjs --liste   gibt zusätzlich je ID die Fundstellen aus
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const SKIPPED = new Set(['node_modules', 'dist', 'coverage', '.tmp']);
const TEST_FILE = /\.(test\.tsx?|spec\.ts)$/;
/* it('…'), test(`…`), describe('…') und das Ende von it.each(…)('…'). */
const TITLE = /(?:\b(?:it|test|describe)\(|\]\)\()\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g;
/* „AK-F4-1a“, auch „AK-F4-1a, 1b“, „AK-A-7a bis AK-A-7e“ und „AK-F4-3a bis 3d“. */
const MENTION = /AK-([A-Z0-9]+)-(\d+)([a-z])((?:(?:, | und |\/| bis )(?:AK-[A-Z0-9]+-)?\d*[a-z](?![\wäöü]))*)/g;
const FOLLOWING = /(, | und |\/| bis )(?:AK-([A-Z0-9]+)-)?(\d*)([a-z])/g;

const read = (path) => readFileSync(join(root, path), 'utf8');

function testFiles(dir) {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = `${dir}/${name}`;
    if (SKIPPED.has(name)) return [];
    if (statSync(join(root, path)).isDirectory()) return testFiles(path);
    return TEST_FILE.test(name) ? [path] : [];
  });
}

/** Buchstaben von `from` bis `to`, ohne `from`. */
function letters(from, to) {
  const count = to.charCodeAt(0) - from.charCodeAt(0);
  return Array.from({ length: Math.max(count, 0) }, (_, i) => String.fromCharCode(from.charCodeAt(0) + i + 1));
}

function expand([, area, story, letter, rest]) {
  const ids = [`AK-${area}-${story}${letter}`];
  let last = { area, story, letter };
  for (const [, joint, ownArea, number, next] of rest.matchAll(FOLLOWING)) {
    const current = { area: ownArea ?? last.area, story: number || last.story, letter: next };
    const range = joint === ' bis ' && current.area === last.area && current.story === last.story;
    const all = range ? letters(last.letter, next) : [next];
    ids.push(...all.map((one) => `AK-${current.area}-${current.story}${one}`));
    last = current;
  }
  return ids;
}

/** Der Test, zu dem eine Fundstelle gehört. Zeilen einer it.each-Tabelle gehören zum Namen danach. */
function titleFor(text, index, titles) {
  const line = text.slice(text.lastIndexOf('\n', index) + 1, index);
  const inTable = /^\s*\[\s*['"`]$/.test(line);
  if (inTable) return titles.find((title) => title.end > index);
  return titles.findLast((title) => title.start <= index);
}

function mentions(path) {
  const text = read(path);
  const titles = [...text.matchAll(TITLE)].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
    name: match[2],
  }));
  return [...text.matchAll(MENTION)].flatMap((match) => {
    const title = titleFor(text, match.index, titles);
    return title ? expand(match).map((id) => ({ id, path, name: title.name })) : [];
  });
}

const criteria = [...read('docs/anforderungen/user-stories.md').matchAll(/\*\*(AK-[A-Z0-9]+-\d+[a-z])\*\*/g)].map(
  (match) => match[1],
);
const found = ['spiele/src', 'server/src', 'client/src', 'e2e'].flatMap(testFiles).flatMap(mentions);
const listPath = 'docs/qa/testfaelle.md';
const rows = existsSync(join(root, listPath)) ? read(listPath).split('\n') : [];
const rowOf = (id) => rows.find((row) => row.startsWith(`| ${id} |`));

if (process.argv.includes('--liste')) {
  for (const id of criteria) {
    const hits = new Set(found.filter((hit) => hit.id === id).map((hit) => `${hit.path}: ${hit.name}`));
    console.log([id, ...hits].join('\n  '));
  }
}

const tested = new Set(found.map((hit) => hit.id));
const unknown = [...tested].filter((id) => !criteria.includes(id));
const problems = [
  ...criteria.filter((id) => !rowOf(id)).map((id) => `${id}: fehlt in ${listPath}`),
  ...criteria
    .filter((id) => !tested.has(id) && !rowOf(id)?.includes('Lücke:'))
    .map((id) => `${id}: weder Test noch begründete Lücke`),
  ...unknown.map((id) => `${id}: in Tests genannt, aber nicht in den User Stories`),
];

console.log(`${criteria.length} Kriterien, ${criteria.filter((id) => tested.has(id)).length} mit Test.`);
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
}
