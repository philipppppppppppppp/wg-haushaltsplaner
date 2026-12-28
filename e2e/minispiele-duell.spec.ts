/*
 * Integrationstest der Minispiele (#70): je Spiel ein vollständiges Duell (A am Handy, B am PC,
 * gespielt nur über die Oberfläche) und die Fälle, die alle Spiele betreffen. Lange Partien kürzt
 * die Playwright-Uhr ab. Die Fenstergrößen setzt die Datei selbst, sie läuft deshalb nur im
 * Desktop-Projekt.
 */
import type { Locator, Page } from '@playwright/test';
import { POSITIONS } from 'spiele/endspiel';
import { score as endspielScore } from 'spiele/endspiel';
import { score as fallobstScore } from 'spiele/fallobst';
import { score as setzkastenScore } from 'spiele/setzkasten';
import { score as troedelScore } from 'spiele/troedelschlacht';
import { score as ueberschlagScore } from 'spiele/ueberschlag';
import { SOLUTIONS } from '../spiele/src/endspiel/solutions.fixture.js';
import {
  ageDuels,
  call,
  checkOff,
  createTask,
  expect,
  findTask,
  PASSWORD,
  test,
  toast,
  type Person,
} from './support.js';

test.use({ hasTouch: true });

const PHONE = { width: 390, height: 844 };
const PC = { width: 1280, height: 800 };

interface Run {
  runId: number;
  seed: number;
  score: number | null;
}

interface Listed {
  id: number;
  game: string;
  seed: number | null;
  status: string;
  result: null | { scores: { challenger: number; opponent: number } | null };
}

interface Lists {
  incoming: Listed[];
  outgoing: Listed[];
  history: Listed[];
}

interface Game {
  id: string;
  name: string;
  tile: RegExp;
  score: (seed: number, log: string) => number | null;
}

const GAMES = {
  setzkasten: {
    id: 'setzkasten',
    name: 'Setzkasten',
    tile: /Setzkasten Steine legen/,
    score: setzkastenScore,
  },
  endspiel: { id: 'endspiel', name: 'Endspiel', tile: /Endspiel Schach/, score: endspielScore },
  fallobst: { id: 'fallobst', name: 'Fallobst', tile: /Fallobst Obst/, score: fallobstScore },
  ueberschlag: {
    id: 'ueberschlag',
    name: 'Überschlag',
    tile: /Überschlag Mit/,
    score: ueberschlagScore,
  },
  troedelschlacht: {
    id: 'troedelschlacht',
    name: 'Trödelschlacht',
    tile: /Trödelschlacht Figuren/,
    score: troedelScore,
  },
} satisfies Record<string, Game>;

const frame = (page: Page, game: Game) => page.getByRole('dialog', { name: game.name });
const challengeForm = (page: Page) => page.getByRole('dialog', { name: 'Herausfordern' });
const resultDialog = (page: Page) => page.getByRole('dialog', { name: 'Duell-Ergebnis' });
const duels = (person: Person) => call<Lists>(person.page, 'get', '/api/duels');
const playButton = (page: Page, from: string) =>
  page.getByRole('button', { name: new RegExp(`^Spielen gegen ${from} `) });
const sendButton = (page: Page, to = 'Bodo') =>
  challengeForm(page).getByRole('button', { name: `An ${to} schicken` });

async function openDuels(page: Page) {
  await page.goto('/duelle');
  await expect(page.getByRole('heading', { name: 'Verlauf' })).toBeVisible();
}

/** Alva (Handy) und Bodo (PC) mit je einer Aufgabe; die Uhr lässt sich vorstellen. */
async function flat(
  newFlat: (names: string[]) => Promise<Person[]>,
  names = ['Alva', 'Bodo'],
): Promise<Person[]> {
  const people = await newFlat(names);
  const [alva, bodo] = people as [Person, Person];
  await alva.page.setViewportSize(PHONE);
  await bodo.page.setViewportSize(PC);
  for (const person of people) await person.page.clock.install();
  await createTask(alva, 'Küche wischen', alva);
  await createTask(bodo, 'Bad putzen', bodo);
  return people;
}

/** Spiel auswählen und „Herausfordern“, dann „Spielen“. Liefert die Startlage. */
async function startRun(page: Page, game: Game, to = 'Bodo'): Promise<Run> {
  await openDuels(page);
  await page.getByRole('button', { name: game.tile }).click();
  await frame(page, game).getByRole('button', { name: 'Herausfordern' }).click();
  await challengeForm(page).getByLabel('Gegen wen?').selectOption({ label: to });
  const response = page.waitForResponse((r) => r.url().endsWith('/api/duels/runs') && r.ok());
  await challengeForm(page).getByRole('button', { name: 'Spielen' }).click();
  return (await (await response).json()) as Run;
}

/** Die Herausforderung annehmen: erster eigener Einsatz, dann „Spielen“. */
async function accept(page: Page, game: Game, from = 'Alva') {
  await openDuels(page);
  await playButton(page, from).click();
  const dialog = page.getByRole('dialog', { name: `Duell gegen ${from}` });
  await dialog.getByRole('button', { name: 'Spielen' }).click();
  await expect(frame(page, game)).toBeVisible();
}

/** „Beenden“ mit Nachfrage, oder „Zum Ergebnis“, wenn die Partie schon vorbei ist. */
async function quit(page: Page, game: Game) {
  const bar = frame(page, game).locator('.wg-game__bar button');
  await expect(bar).toBeVisible();
  const over = (await bar.innerText()) === 'Zum Ergebnis';
  await bar.click();
  if (over) return;
  const question = page.getByRole('dialog', { name: /beenden\?$/ });
  await question.getByRole('button', { name: 'Beenden' }).click();
}

/** Was auf dem Handy als Ergebnis steht, abschicken. Liefert Punkte und Protokoll. */
async function send(page: Page, game: Game, run: Run) {
  const shown = challengeForm(page).locator('.wg-score b');
  await expect(shown).toBeVisible();
  const points = Number(await shown.innerText());
  const request = page.waitForRequest(
    (r) => r.url().endsWith('/api/duels') && r.method() === 'POST',
  );
  await sendButton(page).click();
  const { log } = (await request).postDataJSON() as { log: string };
  await expect(toast(page, 'Bodo ist herausgefordert.')).toBeVisible();
  expect(points, 'Oberfläche gleich Regelwerk').toBe(game.score(run.seed, log));
  return { points, log };
}

/** Alle Antworten von /api/ an eine Seite mitschreiben. */
function record(page: Page) {
  const pending: Promise<string>[] = [];
  page.on('response', (response) => {
    if (response.url().includes('/api/')) pending.push(response.text().catch(() => ''));
  });
  return async () => (await Promise.all(pending)).join('\n');
}

/** Offen: Bodo erfährt weder Punkte noch Züge, weder auf der Seite noch im Netz. */
async function expectHidden(bodo: Person, run: Run, log: string) {
  const bodies = record(bodo.page);
  await bodo.page.goto('/');
  await expect(playButton(bodo.page, 'Alva')).toBeVisible();
  await openDuels(bodo.page);
  const request = bodo.page.getByRole('listitem').filter({ hasText: 'fordert dich heraus' });
  await expect(request).not.toContainText(/Punkt/);
  await playButton(bodo.page, 'Alva').click();
  const dialog = bodo.page.getByRole('dialog', { name: 'Duell gegen Alva' });
  await expect(dialog.getByRole('button', { name: 'Spielen' })).toBeVisible();
  await expect(dialog).not.toContainText(/Punkt/);
  await dialog.getByRole('button', { name: 'Abbrechen' }).click();

  const { incoming } = await duels(bodo);
  expect(incoming).toHaveLength(1);
  expect(incoming[0]).toMatchObject({ seed: run.seed, status: 'open', result: null });
  const direct: string[] = [];
  for (const url of ['/api/duels', '/api/overview']) {
    direct.push(await (await bodo.page.request.get(url)).text());
  }
  const all = `${await bodies()}\n${direct.join('\n')}`;
  expect(all).toContain('"open"');
  expect(all).not.toMatch(/"(log|score|scores|challengerScore|moves)":/);
  if (log.length >= 6) expect(all).not.toContain(log);
}

/** Bodos Ergebnis steht fest: Punkte, Einsätze (R6) und Verlauf auf beiden Seiten. */
async function expectOutcome(
  alva: Person,
  bodo: Person,
  game: Game,
  run: Run,
  alvaRun: { points: number; log: string },
  bodoLog: Promise<string>,
) {
  const result = resultDialog(bodo.page);
  await expect(result).toBeVisible();
  const bodoPoints = game.score(run.seed, await bodoLog)!;
  const scores = result.getByRole('list', { name: 'Punktestände' }).getByRole('listitem');
  await expect(scores.first()).toContainText(`Alva${alvaRun.points}`);
  await expect(scores.last()).toContainText(`Du${bodoPoints}`);
  const [finished] = (await duels(bodo)).history;
  expect(finished?.result?.scores, 'Server').toEqual({
    challenger: alvaRun.points,
    opponent: bodoPoints,
  });

  const winner = Math.sign(alvaRun.points - bodoPoints);
  const follows = {
    1: { bodo: '„Küche wischen“ geht an dich.', alva: '„Küche wischen“ geht an Bodo.' },
    '-1': { bodo: '„Bad putzen“ geht an Alva.', alva: '„Bad putzen“ geht an dich.' },
    0: { bodo: 'Alles bleibt, wie es ist.', alva: 'Alles bleibt, wie es ist.' },
  }[winner as -1 | 0 | 1];
  await expect(result).toContainText(follows.bodo);
  await result.getByRole('button', { name: 'Fertig' }).click();

  expect((await findTask(alva, 'Küche wischen')).assignee.id).toBe(
    winner > 0 ? bodo.userId : alva.userId,
  );
  expect((await findTask(alva, 'Bad putzen')).assignee.id).toBe(
    winner < 0 ? alva.userId : bodo.userId,
  );

  const high = Math.max(alvaRun.points, bodoPoints);
  const low = Math.min(alvaRun.points, bodoPoints);
  const who = { 1: 'Du gewinnst', '-1': 'Bodo gewinnt', 0: 'Unentschieden' }[winner as -1 | 0 | 1];
  // Verlauf auf beiden Seiten: Paarung, Spielname und Punkte als sichtbarer Text.
  const seenByBodo = {
    1: 'Alva gewinnt',
    '-1': 'Du gewinnst',
    0: 'Unentschieden',
  }[winner as -1 | 0 | 1];
  await openDuels(bodo.page);
  await expect(
    bodo.page.getByRole('listitem').filter({ hasText: 'Alva gegen dich' }),
  ).toContainText(`${game.name}: ${seenByBodo} ${high}:${low} Punkte, heute`);
  await openDuels(alva.page);
  const row = alva.page.getByRole('listitem').filter({ hasText: 'Du gegen Bodo' });
  await expect(row).toContainText(`${game.name}: ${who} ${high}:${low} Punkte, heute`);
  await row.getByRole('button', { name: /^Ansehen: / }).click();
  await expect(resultDialog(alva.page)).toContainText(follows.alva);
}

/** Protokoll, das Bodo beim Spielen abschickt. */
const playedLog = (page: Page) =>
  page
    .waitForRequest((r) => /\/api\/duels\/\d+\/play$/.test(r.url()))
    .then((r) => (r.postDataJSON() as { log: string }).log);

/* --- Setzkasten ------------------------------------------------------------------------------ */

const pieces = (page: Page) =>
  frame(page, GAMES.setzkasten).getByRole('group', { name: 'Deine Teile' });

/** Ein Teil nur mit der Tastatur in eine Ecke legen. */
async function placeByKeys(page: Page, corner: 'oben links' | 'unten rechts') {
  await pieces(page).getByRole('button').first().press('Enter');
  const keys = corner === 'oben links' ? ['ArrowLeft', 'ArrowUp'] : ['ArrowRight', 'ArrowDown'];
  for (const key of keys) {
    for (let step = 0; step < 7; step += 1) await page.keyboard.press(key);
  }
  await page.keyboard.press('Enter');
}

test('Setzkasten: Finger gegen Tastatur, Bodo gewinnt', async ({ newFlat }) => {
  const game = GAMES.setzkasten;
  const [alva, bodo] = (await flat(newFlat)) as [Person, Person];
  const run = await startRun(alva.page, game);
  await expect(pieces(alva.page)).toBeVisible();
  const start = await pieces(alva.page).ariaSnapshot();
  await pieces(alva.page).getByRole('button').first().tap();
  await frame(alva.page, game)
    .getByRole('application')
    .tap({ position: { x: 20, y: 20 } });
  await expect(frame(alva.page, game).getByText('Noch 29 Teile')).toBeVisible();
  await quit(alva.page, game);
  const mine = await send(alva.page, game, run);

  await expectHidden(bodo, run, mine.log);
  await accept(bodo.page, game);
  await expect(pieces(bodo.page)).toBeVisible();
  expect(await pieces(bodo.page).ariaSnapshot(), 'dieselbe Startlage').toBe(start);
  const log = playedLog(bodo.page);
  await placeByKeys(bodo.page, 'oben links');
  await placeByKeys(bodo.page, 'unten rechts');
  await quit(bodo.page, game);
  await expectOutcome(alva, bodo, game, run, mine, log);
});

/* --- Endspiel -------------------------------------------------------------------------------- */

test('Endspiel: Alva setzt mit dem Finger matt und gewinnt', async ({ newFlat }) => {
  const game = GAMES.endspiel;
  const [alva, bodo] = (await flat(newFlat)) as [Person, Person];
  const run = await startRun(alva.page, game);
  const board = frame(alva.page, game).getByRole('grid');
  await expect(board).toBeVisible();
  const start = await board.ariaSnapshot();
  const moves = SOLUTIONS[(run.seed >>> 0) % POSITIONS.length]!.split(',');
  for (const [index, move] of moves.entries()) {
    const cell = (square: string) =>
      board.getByRole('gridcell', { name: new RegExp(`^${square},`) });
    await cell(move.slice(0, 2)).tap();
    await expect(cell(move.slice(0, 2))).toHaveAttribute('aria-selected', 'true');
    await cell(move.slice(2, 4)).tap();
    if (move.length === 5) {
      const piece = { q: 'Dame', r: 'Turm', b: 'Läufer', n: 'Springer' }[move[4] as 'q'];
      await alva.page.getByRole('button', { name: piece }).tap();
    }
    // Antwort des Gegners abwarten.
    if (index < moves.length - 1) await alva.page.clock.runFor(600);
  }
  await expect(frame(alva.page, game).getByText(/^Matt im/)).toBeVisible();
  await quit(alva.page, game);
  const mine = await send(alva.page, game, run);
  expect(mine.points).toBeGreaterThan(0);

  await expectHidden(bodo, run, mine.log);
  await accept(bodo.page, game);
  const other = frame(bodo.page, game).getByRole('grid');
  await expect(other).toBeVisible();
  expect(await other.ariaSnapshot(), 'dieselbe Startlage').toBe(start);
  const log = playedLog(bodo.page);
  await quit(bodo.page, game);
  await expectOutcome(alva, bodo, game, run, mine, log);
});

/* --- Fallobst -------------------------------------------------------------------------------- */

test('Fallobst: beide schießen gleich, Gleichstand, alles bleibt', async ({ newFlat }) => {
  const game = GAMES.fallobst;
  const [alva, bodo] = (await flat(newFlat)) as [Person, Person];
  async function oneShot(page: Page) {
    const sling = frame(page, game).getByRole('application');
    await sling.press('Enter');
    await expect(frame(page, game).getByText('Noch 4 Schuss')).toBeVisible();
    await page.clock.runFor(8000);
    await expect(frame(page, game).getByText(/^Schuss 1: /)).toBeAttached({ timeout: 15_000 });
  }
  const run = await startRun(alva.page, game);
  await oneShot(alva.page);
  await quit(alva.page, game);
  const mine = await send(alva.page, game, run);

  await expectHidden(bodo, run, mine.log);
  await accept(bodo.page, game);
  const log = playedLog(bodo.page);
  await oneShot(bodo.page);
  await quit(bodo.page, game);
  await expectOutcome(alva, bodo, game, run, mine, log);
});

/* --- Überschlag ------------------------------------------------------------------------------ */

/** Finger auf die Bahn legen, die Uhr vorstellen, wieder heben. */
async function holdFinger(page: Page, surface: Locator, milliseconds: number) {
  const box = (await surface.boundingBox())!;
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await page.clock.runFor(milliseconds);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

test('Überschlag: Alva hält mit dem Finger länger und gewinnt', async ({ newFlat }) => {
  const game = GAMES.ueberschlag;
  const [alva, bodo] = (await flat(newFlat)) as [Person, Person];
  const run = await startRun(alva.page, game);
  const surface = frame(alva.page, game).getByRole('application');
  await expect(surface).toBeFocused();
  await expect(frame(alva.page, game).getByText(/^Halten gibt Gas/)).toBeVisible();
  await holdFinger(alva.page, surface, 2500);
  await quit(alva.page, game);
  const mine = await send(alva.page, game, run);

  await expectHidden(bodo, run, mine.log);
  await accept(bodo.page, game);
  const other = frame(bodo.page, game).getByRole('application');
  await expect(frame(bodo.page, game).getByText(/^Halten gibt Gas/)).toBeVisible();
  const log = playedLog(bodo.page);
  await other.focus();
  await bodo.page.keyboard.down('Space');
  await bodo.page.clock.runFor(400);
  await bodo.page.keyboard.up('Space');
  await quit(bodo.page, game);
  expect(game.score(run.seed, await log)).toBeLessThan(mine.points);
  await expectOutcome(alva, bodo, game, run, mine, log);
});

/* --- Trödelschlacht -------------------------------------------------------------------------- */

/** Ohne Zeichnen rechnet die vorgestellte Uhr zwei Minuten in wenigen Sekunden. */
const skipPainting = () => {
  CanvasRenderingContext2D.prototype.drawImage = () => {};
};

test('Trödelschlacht: eine ganze Partie mit der Tastatur gegen eine abgebrochene', async ({
  newFlat,
}) => {
  test.slow();
  const game = GAMES.troedelschlacht;
  const [alva, bodo] = (await flat(newFlat)) as [Person, Person];
  await alva.page.addInitScript(skipPainting);
  const run = await startRun(alva.page, game);
  const market = frame(alva.page, game);
  await expect(market.getByText('Karte wählen, dann auf deinen Tisch tippen.')).toBeVisible();
  const hand = (page: Page) => frame(page, game).locator('.wg-troedel > :not(.wg-troedel__feld)');
  const start = await hand(alva.page).first().ariaSnapshot();
  const over = market.getByRole('button', { name: 'Zum Ergebnis' });
  for (let turn = 0; turn < 16 && !(await over.isVisible()); turn += 1) {
    await alva.page.keyboard.press(String((turn % 3) + 1));
    await alva.page.keyboard.press('Enter');
    await alva.page.clock.runFor(10_000);
  }
  await expect(over).toBeVisible();
  await over.click();
  const mine = await send(alva.page, game, run);

  await expectHidden(bodo, run, mine.log);
  await accept(bodo.page, game);
  await expect(hand(bodo.page).first()).toBeVisible();
  expect(await hand(bodo.page).first().ariaSnapshot(), 'dieselbe Startlage').toBe(start);
  const log = playedLog(bodo.page);
  await quit(bodo.page, game);
  await expectOutcome(alva, bodo, game, run, mine, log);
});

/* --- Übergreifendes -------------------------------------------------------------------------- */

/** Setzkasten mit einem Teil spielen und beenden; das Ergebnis steht dann im Formular. */
async function onePiece(page: Page) {
  await placeByKeys(page, 'oben links');
  await quit(page, GAMES.setzkasten);
}

async function challengeSetzkasten(alva: Person, to = 'Bodo') {
  const run = await startRun(alva.page, GAMES.setzkasten, to);
  await onePiece(alva.page);
  await sendButton(alva.page, to).click();
  await expect(toast(alva.page, `${to} ist herausgefordert.`)).toBeVisible();
  return run;
}

/** Ohne neues Spiel: „Spielen“ zeigt nur das feste Ergebnis, das sich abschicken lässt. */
async function challengeWithStanding(alva: Person, to = 'Bodo'): Promise<Run> {
  const run = await startRun(alva.page, GAMES.setzkasten, to);
  await expect(challengeForm(alva.page)).toContainText(
    /Dein Ergebnis von \d+ Punkt(en)? gilt noch/,
  );
  await expect(frame(alva.page, GAMES.setzkasten)).toHaveCount(0);
  await sendButton(alva.page, to).click();
  await expect(toast(alva.page, `${to} ist herausgefordert.`)).toBeVisible();
  return run;
}

test('je Spiel nur ein offenes Duell; zurückziehen behält, ablehnen erneuert', async ({
  newFlat,
}) => {
  const [alva, bodo] = (await flat(newFlat)) as [Person, Person];
  const first = await challengeSetzkasten(alva);

  await alva.page.getByRole('button', { name: GAMES.setzkasten.tile }).click();
  await frame(alva.page, GAMES.setzkasten).getByRole('button', { name: 'Herausfordern' }).click();
  await challengeForm(alva.page).getByRole('button', { name: 'Spielen' }).click();
  await expect(challengeForm(alva.page).getByRole('alert')).toHaveText(
    'Deine Herausforderung in diesem Spiel ist noch offen. Warte, bis die andere Person gespielt hat, oder zieh sie zurück.',
  );
  await challengeForm(alva.page).getByRole('button', { name: 'Abbrechen' }).click();

  const [open] = (await duels(alva)).outgoing;
  await alva.page.getByRole('button', { name: /^Zurückziehen/ }).click();
  await expect(toast(alva.page, 'Duell zurückgezogen.')).toBeVisible();
  const again = await challengeWithStanding(alva);
  expect(again).toMatchObject({ runId: first.runId, seed: first.seed });
  expect((await duels(alva)).outgoing[0]?.id).not.toBe(open?.id);

  await openDuels(bodo.page);
  await bodo.page.getByRole('button', { name: /^Ablehnen: Duell von Alva/ }).click();
  await expect(toast(bodo.page, 'Duell abgelehnt.')).toBeVisible();
  await expect(playButton(bodo.page, 'Alva')).toHaveCount(0);
  const fresh = await startRun(alva.page, GAMES.setzkasten);
  expect(fresh.runId).not.toBe(first.runId);
  expect(fresh.score).toBeNull();
  await expect(pieces(alva.page)).toBeVisible();
});

test('zwei Spiele gleichzeitig zwischen denselben Personen', async ({ newFlat }) => {
  const [alva, bodo] = (await flat(newFlat)) as [Person, Person];
  await challengeSetzkasten(alva);
  await startRun(alva.page, GAMES.endspiel);
  await quit(alva.page, GAMES.endspiel);
  await sendButton(alva.page).click();
  await expect(toast(alva.page, 'Bodo ist herausgefordert.').first()).toBeVisible();

  await expect(alva.page.getByText('Bodo, Setzkasten')).toBeVisible();
  await expect(alva.page.getByText('Bodo, Endspiel')).toBeVisible();
  await openDuels(bodo.page);
  await expect(playButton(bodo.page, 'Alva')).toHaveCount(2);

  // Beide setzen dieselbe Aufgabe: Nach dem ersten Ergebnis verfällt das andere Duell (R6).
  const endspiel = bodo.page.getByRole('listitem').filter({ hasText: 'heraus: Endspiel' });
  await endspiel.getByRole('button', { name: /^Spielen/ }).click();
  const dialog = bodo.page.getByRole('dialog', { name: 'Duell gegen Alva' });
  await dialog.getByRole('button', { name: 'Spielen' }).click();
  await quit(bodo.page, GAMES.endspiel);
  await expect(resultDialog(bodo.page)).toContainText('Unentschieden');
  const after = await duels(alva);
  expect(after.outgoing).toHaveLength(0);
  expect(after.history.map((duel) => `${duel.game}:${duel.status}`).sort()).toEqual([
    'endspiel:finished',
    'setzkasten:expired',
  ]);
  await challengeWithStanding(alva);
});

test('Einsatz erledigt, während Bodo spielt: Meldung, Alvas Ergebnis bleibt (R5)', async ({
  newFlat,
}) => {
  const [alva, bodo] = (await flat(newFlat)) as [Person, Person];
  const first = await challengeSetzkasten(alva);
  await accept(bodo.page, GAMES.setzkasten);
  await placeByKeys(bodo.page, 'oben links');
  await alva.page.goto('/');
  await checkOff(alva.page, 'Küche wischen').click();
  await expect(toast(alva.page, /Erledigt/)).toBeVisible();

  await quit(bodo.page, GAMES.setzkasten);
  const dialog = bodo.page.getByRole('dialog', { name: 'Duell gegen Alva' });
  await expect(dialog.getByRole('alert')).toContainText('Dieses Duell gilt nicht mehr.');
  await dialog.getByRole('button', { name: 'Später' }).click();
  await expect(bodo.page.getByText(/^Verfallen,/)).toBeVisible();
  await createTask(alva, 'Flur saugen', alva);
  expect(await challengeWithStanding(alva)).toMatchObject({ runId: first.runId });
});

test('keine Frist; ein gelöschter Einsatz lässt das Duell verfallen', async ({ newFlat }) => {
  const [alva, bodo] = (await flat(newFlat)) as [Person, Person];
  const first = await challengeSetzkasten(alva);

  // Die Anforderungen kennen keine Frist: Auch nach einem Jahr ist das Duell offen.
  ageDuels(alva.userId, 365);
  await openDuels(bodo.page);
  await expect(playButton(bodo.page, 'Alva')).toBeVisible();

  const task = await findTask(alva, 'Küche wischen');
  const deleted = await alva.page.request.delete(`/api/tasks/${task.id}`, {
    headers: { 'X-WG-Client': 'web' },
  });
  expect(deleted.ok()).toBe(true);
  await openDuels(bodo.page);
  await expect(playButton(bodo.page, 'Alva')).toHaveCount(0);
  await expect(bodo.page.getByText(/^Verfallen,/)).toBeVisible();
  await createTask(alva, 'Flur saugen', alva);
  expect(await challengeWithStanding(alva)).toMatchObject({
    runId: first.runId,
  });
});

test('zwei Tabs nehmen gleichzeitig an: genau eine Auswertung', async ({ newFlat }) => {
  const [alva, bodo] = (await flat(newFlat)) as [Person, Person];
  await challengeSetzkasten(alva);
  const tabs = [bodo.page, await bodo.page.context().newPage()];
  for (const tab of tabs) {
    await accept(tab, GAMES.setzkasten);
    await placeByKeys(tab, 'oben links');
    await frame(tab, GAMES.setzkasten).getByRole('button', { name: 'Beenden' }).click();
  }
  await Promise.all(
    tabs.map((tab) =>
      tab
        .getByRole('dialog', { name: /beenden\?$/ })
        .getByRole('button', { name: 'Beenden' })
        .click(),
    ),
  );
  const lost = 'Dieses Duell gilt nicht mehr.';
  await expect
    .poll(async () => {
      const seen = await Promise.all(
        tabs.map(async (tab) => ({
          won: await resultDialog(tab).count(),
          lost: await tab.getByRole('alert').filter({ hasText: lost }).count(),
        })),
      );
      return [seen[0]!.won + seen[1]!.won, seen[0]!.lost + seen[1]!.lost];
    })
    .toEqual([1, 1]);
  expect((await duels(bodo)).history.map((duel) => duel.status)).toEqual(['finished']);
});

test('WG verlassen und entfernt werden während eines offenen Duells', async ({ newFlat }) => {
  const [alva, bodo, cleo] = (await flat(newFlat, ['Alva', 'Bodo', 'Cleo'])) as [
    Person,
    Person,
    Person,
  ];
  const first = await challengeSetzkasten(alva);

  // Bodo verlässt die WG, während sein Spiel offen ist.
  await accept(bodo.page, GAMES.setzkasten);
  await placeByKeys(bodo.page, 'oben links');
  await call(bodo.page, 'post', '/api/wg/leave');
  const rejected = bodo.page.waitForResponse((r) => /\/api\/duels\/\d+\/play$/.test(r.url()));
  await quit(bodo.page, GAMES.setzkasten);
  expect((await rejected).status()).toBe(409);
  await expect(bodo.page.getByRole('button', { name: 'Abmelden' })).toBeVisible();
  await openDuels(alva.page);
  await expect(alva.page.getByText('Keine offenen Herausforderungen von dir.')).toBeVisible();
  await expect(alva.page.getByText(/^Verfallen,/)).toBeVisible();
  expect(await challengeWithStanding(alva, 'Cleo')).toMatchObject({ runId: first.runId });

  const removed = await alva.page.request.delete(`/api/wg/members/${cleo.userId}`, {
    headers: { 'X-WG-Client': 'web' },
  });
  expect(removed.ok()).toBe(true);
  await openDuels(alva.page);
  await expect(alva.page.getByText('Keine offenen Herausforderungen von dir.')).toBeVisible();
  await expect(alva.page.getByText(/^Verfallen,/)).toHaveCount(2);
});

test('Gegenperson ohne Aufgabe: Hinweis statt Spiel, Ablehnen geht', async ({ newFlat }) => {
  const [alva, , cleo] = (await flat(newFlat, ['Alva', 'Bodo', 'Cleo'])) as [
    Person,
    Person,
    Person,
  ];
  await challengeSetzkasten(alva, 'Cleo');
  await openDuels(cleo.page);
  await playButton(cleo.page, 'Alva').click();
  const dialog = cleo.page.getByRole('dialog', { name: 'Duell gegen Alva' });
  await expect(dialog).toContainText('Du brauchst eine offene Aufgabe als Einsatz.');
  await expect(dialog.getByRole('button', { name: 'Spielen' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Schließen' }).click();
  await cleo.page.getByRole('button', { name: /^Ablehnen: Duell von Alva/ }).click();
  await expect(toast(cleo.page, 'Duell abgelehnt.')).toBeVisible();
});

test('Abmelden mitten im Spiel: nach dem Anmelden ist der Stand noch da', async ({ newFlat }) => {
  const [alva] = (await flat(newFlat)) as [Person];
  const page = alva.page;
  await startRun(page, GAMES.setzkasten);
  await placeByKeys(page, 'oben links');

  const other = await page.context().newPage();
  await other.goto('/mehr');
  await other.getByRole('button', { name: 'Abmelden' }).click();
  await expect(toast(other, 'Abgemeldet.')).toBeVisible();
  // Zweiten Tab wieder schließen: Im Hintergrund zeichnet der erste sonst nur noch gebremst.
  await other.close();

  // Weiterspielen geht noch, erst der nächste Aufruf merkt es.
  await quit(page, GAMES.setzkasten);
  await sendButton(page).click();
  await expect(page.getByText('Deine Anmeldung ist abgelaufen.')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByLabel('E-Mail').fill(alva.email);
  await page.getByLabel('Passwort', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).last().click();
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
  await startRun(page, GAMES.setzkasten);
  await sendButton(page).click();
  await expect(toast(page, 'Bodo ist herausgefordert.')).toBeVisible();
});

test('Netz weg beim Abschicken: Meldung, der zweite Versuch klappt (beide Seiten)', async ({
  newFlat,
}) => {
  const [alva, bodo] = (await flat(newFlat)) as [Person, Person];
  const offline = 'Keine Verbindung zum Server.';
  await startRun(alva.page, GAMES.setzkasten);
  await onePiece(alva.page);
  await alva.page.context().setOffline(true);
  await sendButton(alva.page).click();
  await expect(challengeForm(alva.page).getByRole('alert')).toContainText(offline);
  await alva.page.context().setOffline(false);
  await sendButton(alva.page).click();
  await expect(toast(alva.page, 'Bodo ist herausgefordert.')).toBeVisible();

  await accept(bodo.page, GAMES.setzkasten);
  await placeByKeys(bodo.page, 'oben links');
  await bodo.page.context().setOffline(true);
  await quit(bodo.page, GAMES.setzkasten);
  const dialog = bodo.page.getByRole('dialog', { name: 'Duell gegen Alva' });
  await expect(dialog.getByRole('alert')).toContainText(offline);
  await bodo.page.context().setOffline(false);
  await dialog.getByRole('button', { name: 'Erneut abschicken' }).click();
  await expect(resultDialog(bodo.page)).toContainText('Unentschieden');
});
