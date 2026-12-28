/*
 * Q-FE-2: Jedes Akzeptanzkriterium (AK-ID) aus den User Stories braucht einen Test oder eine
 * begründete Lücke. Gezählt werden nur IDs in den Namen wirklich laufender Tests und Testgruppen;
 * Kommentare, skip, todo und fixme zählen nicht. Außerdem muss jede Datei und jeder Testname aus
 * der Tabelle in docs/qa/testfaelle.md existieren. Begründete Lücken stehen dort in der Zeile der
 * ID mit „Lücke:“.
 *
 *   node scripts/pruefe-testfaelle.mjs           prüft und endet bei Fehlern mit Code 1
 *   node scripts/pruefe-testfaelle.mjs --liste   gibt zusätzlich je ID die Fundstellen aus
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('..', import.meta.url));
const SKIPPED = new Set(['node_modules', 'dist', 'coverage', '.tmp']);
const TEST_FILE = /\.(test\.tsx?|spec\.ts)$/;
const ROOTS = new Set(['it', 'test', 'describe']);
const MODIFIERS = new Set(['describe', 'only', 'each', 'concurrent', 'sequential', 'parallel', 'serial', 'fails']);
/* Auch bedingtes Überspringen zählt nicht: Ob der Test läuft, steht dann nicht fest. */
const OFF = new Set(['skip', 'todo', 'fixme', 'skipIf', 'runIf']);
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

/** „it.each(tabelle)“ wird zu { parts: ['it', 'each'], table: tabelle }. */
function chain(node) {
  if (ts.isIdentifier(node)) return { parts: [node.text], table: undefined };
  if (ts.isPropertyAccessExpression(node)) {
    const inner = chain(node.expression);
    return { ...inner, parts: [...inner.parts, node.name.text] };
  }
  if (!ts.isCallExpression(node)) return { parts: [], table: undefined };
  return { parts: chain(node.expression).parts, table: node.arguments[0] };
}

function titleText(node) {
  if (!node) return undefined;
  if (ts.isStringLiteralLike(node)) return node.text;
  return ts.isTemplateExpression(node) ? node.getText().slice(1, -1) : undefined;
}

/** Ist der Knoten ein Test oder eine Testgruppe? */
function testCall(node) {
  if (!ts.isCallExpression(node)) return undefined;
  const { parts, table } = chain(node.expression);
  const [root, ...modifiers] = parts;
  const title = titleText(node.arguments[0]);
  const known = ROOTS.has(root) && modifiers.every((part) => MODIFIERS.has(part) || OFF.has(part));
  if (!known || title === undefined) return undefined;
  const group = root === 'describe' || modifiers.includes('describe');
  return { title, table, group, off: modifiers.some((part) => OFF.has(part)) };
}

/** `test.skip()` oder `test.fixme(true, …)` ohne Bedingung im Rumpf. */
function skipsItself(node) {
  const body = node.arguments.at(-1)?.body;
  if (!body || !ts.isBlock(body)) return false;
  return body.statements.some((statement) => {
    const call = ts.isExpressionStatement(statement) ? statement.expression : undefined;
    if (!call || !ts.isCallExpression(call)) return false;
    const [condition] = call.arguments;
    const always = !condition || condition.kind === ts.SyntaxKind.TrueKeyword;
    return always && OFF.has(chain(call.expression).parts.at(-1));
  });
}

/** Die Namen, wie sie im Lauf heißen: bei it.each mit den Werten der Tabelle. */
function runNames({ title, table }) {
  if (!table || !ts.isArrayLiteralExpression(table) || !/%[sdi]/.test(title)) return [title];
  return table.elements.map((row) => {
    const cells = ts.isArrayLiteralExpression(row) ? [...row.elements] : [row];
    return title.replace(/%[sdi]/g, (mark) => titleText(cells.shift()) ?? mark);
  });
}

/** Alle laufenden Tests und Gruppen einer Datei. Eine Gruppe zählt nur mit laufendem Test darin. */
function runningTests(path) {
  const source = ts.createSourceFile(path, read(path), ts.ScriptTarget.Latest, true);
  const running = [];
  function walk(node) {
    const call = testCall(node);
    if (call && (call.off || skipsItself(node))) return false;
    const inside = node.getChildren(source).map(walk).includes(true);
    if (!call) return inside;
    if (!call.group || inside) running.push(call);
    return !call.group || inside;
  }
  walk(source);
  return running;
}

const testsByFile = new Map(
  ['spiele/src', 'server/src', 'client/src', 'e2e']
    .flatMap(testFiles)
    .map((path) => [path, runningTests(path)]),
);

function mentions([path, tests]) {
  return tests.flatMap((test) =>
    runNames(test).flatMap((name) =>
      [...name.matchAll(MENTION)].flatMap((match) =>
        expand(match).map((id) => ({ id, path, name: test.title })),
      ),
    ),
  );
}

/** Einträge „`Datei`: Testname“ der Tabelle, die es so nicht (laufend) gibt. */
function staleReferences(row) {
  const [, id, tests = ''] = row.split('|').map((cell) => cell.trim());
  return tests.split('<br>').flatMap((entry) => {
    const [, path, name] = entry.match(/^`([^`]+)`: (.+)$/) ?? [];
    if (!path) return entry === 'keiner' ? [] : [`${id}: Eintrag nicht lesbar: ${entry}`];
    const found = testsByFile.get(path);
    if (!found) return [`${id}: Testdatei ${path} gibt es nicht`];
    const running = found.some((test) => test.title === name);
    return running ? [] : [`${id}: kein laufender Test „${name}“ in ${path}`];
  });
}

const criteria = [...read('docs/anforderungen/user-stories.md').matchAll(/\*\*(AK-[A-Z0-9]+-\d+[a-z])\*\*/g)].map(
  (match) => match[1],
);
const found = [...testsByFile].flatMap(mentions);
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
  ...rows.filter((row) => /^\| AK-[A-Z0-9]+-\d/.test(row)).flatMap(staleReferences),
];

console.log(`${criteria.length} Kriterien, ${criteria.filter((id) => tested.has(id)).length} mit Test.`);
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
}
