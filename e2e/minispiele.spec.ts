/*
 * Minispiele im Duell (US-F3-4, US-F3-5) mit dem Setzkasten: üben, mit der Tastatur herausfordern,
 * mit dem zweiten Konto annehmen, eine unterbrochene Partie fortsetzen und axe.
 */
import type { Page } from '@playwright/test';
import { score } from 'spiele/fallobst';
import { score as marketScore } from 'spiele/troedelschlacht';
import { score as rideScore } from 'spiele/ueberschlag';
import {
  createTask,
  expect,
  expectNoSevereAxe,
  findTask,
  test,
  toast,
  type Person,
} from './support.js';

const game = (page: Page) => page.getByRole('dialog', { name: 'Setzkasten' });
const pieces = (page: Page) => game(page).getByRole('group', { name: 'Deine Teile' });
const tile = (page: Page) => page.getByRole('button', { name: /Setzkasten Steine legen/ });

async function openDuels(page: Page) {
  await page.goto('/duelle');
  await expect(page.getByRole('heading', { name: 'Verlauf' })).toBeVisible();
}

/** Das nächste Teil nur mit der Tastatur in eine Ecke legen. */
async function placeIn(page: Page, corner: 'oben links' | 'unten rechts') {
  await pieces(page).getByRole('button').first().press('Enter');
  const keys = corner === 'oben links' ? ['ArrowLeft', 'ArrowUp'] : ['ArrowRight', 'ArrowDown'];
  for (const key of keys) {
    for (let step = 0; step < 7; step += 1) await page.keyboard.press(key);
  }
  await page.keyboard.press('Enter');
}

/** „Beenden“ mit Nachfrage. */
async function quit(page: Page) {
  await game(page).getByRole('button', { name: 'Beenden' }).press('Enter');
  const question = page.getByRole('dialog', { name: /beenden\?$/ });
  await question.getByRole('button', { name: 'Beenden' }).press('Enter');
}

/** Kein Fokus auf der Seite selbst: Tastatur und Vorlesehilfe wissen, wo es weitergeht. */
const focusedTag = (page: Page) => page.evaluate(() => document.activeElement?.tagName);

async function startChallenge(from: Person) {
  const page = from.page;
  await openDuels(page);
  await tile(page).press('Enter');
  await game(page).getByRole('button', { name: 'Herausfordern' }).press('Enter');
  const form = page.getByRole('dialog', { name: 'Herausfordern' });
  await expect(form.getByRole('radio', { name: 'Setzkasten' })).toBeChecked();
  await form.getByRole('button', { name: 'Spielen' }).press('Enter');
  await expect(pieces(page)).toBeVisible();
}

/** Zwei Personen mit je einer Aufgabe: „Küche wischen“ (Alva), „Bad putzen“ (Bodo). */
async function flat(newFlat: (names: string[]) => Promise<Person[]>) {
  const [alva, bodo] = (await newFlat(['Alva', 'Bodo'])) as [Person, Person];
  await createTask(alva, 'Küche wischen', alva);
  await createTask(bodo, 'Bad putzen', bodo);
  return { alva, bodo };
}

test('AK-F3-4a: beim Herausfordern steht zuerst die Wahl unter sechs Spielen @handy', async ({
  newFlat,
}) => {
  const { alva } = await flat(newFlat);
  const page = alva.page;
  await openDuels(page);
  await page.getByRole('button', { name: 'Herausfordern', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Herausfordern' });
  for (const name of [
    'Schere, Stein, Papier',
    'Setzkasten',
    'Endspiel',
    'Fallobst',
    'Überschlag',
    'Trödelschlacht',
  ]) {
    await expect(form.getByRole('radio', { name })).toBeVisible();
  }
  // Die Spielwahl ist das erste Bedienelement im Formular.
  await expect(form.locator('input, select').first()).toHaveAttribute('type', 'radio');
});

test('AK-F3-4c, AK-F3-4e: üben: spielen und beenden, ohne Einsatz und ohne Nachfrage @handy', async ({ newFlat }) => {
  const { alva } = await flat(newFlat);
  const page = alva.page;
  await openDuels(page);
  await tile(page).click();
  await game(page).getByRole('button', { name: 'Üben' }).click();
  await placeIn(page, 'oben links');
  await expect(game(page).getByText('Noch 29 Teile')).toBeVisible();
  await game(page).getByRole('button', { name: 'Beenden' }).click();
  // AK-F3-4c, AK-F3-4e: ohne Nachfrage zu, nichts beim Server eingetragen.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(tile(page)).toBeFocused();
  await expect(page.getByText('Keine offenen Herausforderungen von dir.')).toBeVisible();
});

test('herausfordern mit der Tastatur, annehmen, beide sehen das Ergebnis @handy', async ({
  newFlat,
}) => {
  const { alva, bodo } = await flat(newFlat);
  await startChallenge(alva);
  await placeIn(alva.page, 'oben links');
  // AK-F3-4e: Im Duell fragt „Beenden“ nach und nennt den Stand.
  await game(alva.page).getByRole('button', { name: 'Beenden' }).press('Enter');
  const ask = alva.page.getByRole('dialog', { name: /^Mit \d+ Punkt(en)? beenden\?$/ });
  await expect(ask).toBeVisible();
  await ask.getByRole('button', { name: 'Abbrechen' }).press('Enter');
  await quit(alva.page);
  const form = alva.page.getByRole('dialog', { name: 'Herausfordern' });
  await expect(form.locator('.wg-score')).toHaveText(/^\d+ Punkte?$/);
  const alvaScore = await form.locator('.wg-score b').innerText();
  await expect(form.getByRole('button', { name: 'An Bodo schicken' })).toBeFocused();
  await alva.page.keyboard.press('Enter');
  await expect(toast(alva.page, 'Bodo ist herausgefordert.')).toBeVisible();

  // Dieselbe Startlage, ein Teil mehr: Bodo hat sicher mehr Punkte.
  await openDuels(bodo.page);
  await bodo.page.getByRole('button', { name: /^Spielen gegen Alva / }).click();
  await bodo.page
    .getByRole('dialog', { name: 'Duell gegen Alva' })
    .getByRole('button', { name: 'Spielen' })
    .click();
  await placeIn(bodo.page, 'oben links');
  await placeIn(bodo.page, 'unten rechts');
  await quit(bodo.page);

  const result = bodo.page.getByRole('dialog', { name: 'Duell-Ergebnis' });
  await expect(result.getByRole('heading', { name: 'Gewonnen' })).toBeVisible();
  await expect(result).toContainText('„Bad putzen“ geht an Alva.');
  const scores = result.getByRole('list', { name: 'Punktestände' }).getByRole('listitem');
  await expect(scores.first()).toContainText(`Alva${alvaScore}`);
  await expect(scores.last()).toContainText('Du');
  await expect(result.getByRole('button', { name: 'Fertig' })).toBeFocused();
  await bodo.page.keyboard.press('Enter');
  await expect(result).toHaveCount(0);
  expect(await focusedTag(bodo.page)).not.toBe('BODY');

  await openDuels(alva.page);
  await alva.page.getByRole('button', { name: /^Ansehen: .*Setzkasten: Bodo gewinnt/ }).click();
  const seen = alva.page.getByRole('dialog', { name: 'Duell-Ergebnis' });
  await expect(seen).toContainText('„Bad putzen“ geht an dich.');
  expect((await findTask(alva, 'Bad putzen')).assignee.id).toBe(alva.userId);
});

test('AK-F3-4f: Zurück verlässt das Spiel nicht; nach dem Schließen geht es weiter @handy', async ({
  newFlat,
}) => {
  const { alva } = await flat(newFlat);
  await startChallenge(alva);
  await placeIn(alva.page, 'oben links');
  await expect(game(alva.page).getByText('Noch 29 Teile')).toBeVisible();

  await alva.page.goBack();
  const question = alva.page.getByRole('dialog', { name: /beenden\?$/ });
  await expect(question).toBeVisible();
  await question.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(game(alva.page)).toBeVisible();

  // AK-F3-4f: Fenster schließen und neu öffnen: dieselbe Startlage, derselbe Stand.
  const context = alva.page.context();
  await alva.page.close();
  const page = await context.newPage();
  await startChallenge({ ...alva, page });
  await expect(game(page).getByText('Noch 29 Teile')).toBeVisible();
  await expect(pieces(page).getByRole('button')).toHaveCount(2);
});

test('zweiter Tab mit derselben Startlage: Meldung, dann geht es weiter @handy', async ({
  newFlat,
}) => {
  const { alva } = await flat(newFlat);
  const second = alva.page;
  await startChallenge(alva);
  await placeIn(second, 'oben links');
  await quit(second);
  const late = second.getByRole('dialog', { name: 'Herausfordern' });
  await expect(late.getByRole('button', { name: 'An Bodo schicken' })).toBeVisible();

  // Erster Tab: dieselbe Partie abschicken und zurückziehen.
  const first = await second.context().newPage();
  await openDuels(first);
  await tile(first).click();
  await game(first).getByRole('button', { name: 'Herausfordern' }).click();
  const form = first.getByRole('dialog', { name: 'Herausfordern' });
  await form.getByRole('button', { name: 'Spielen' }).click();
  await form.getByRole('button', { name: 'An Bodo schicken' }).click();
  await expect(toast(first, 'Bodo ist herausgefordert.')).toBeVisible();
  await first.getByRole('button', { name: /^Zurückziehen/ }).click();
  await expect(first.getByText('Keine offenen Herausforderungen von dir.')).toBeVisible();

  await late.getByRole('button', { name: 'An Bodo schicken' }).click();
  await expect(late.getByRole('alert')).toContainText(/Dein Ergebnis von \d+ Punkt(en)? gilt noch\./);
  await expect(late.getByRole('button', { name: 'An Bodo schicken' })).toBeFocused();
  await second.keyboard.press('Enter');
  await expect(toast(second, 'Bodo ist herausgefordert.')).toBeVisible();
});

test('unbrauchbares gespeichertes Protokoll: Meldung und neu spielen @handy', async ({
  newFlat,
}) => {
  const { alva, bodo } = await flat(newFlat);
  await startChallenge(alva);
  await placeIn(alva.page, 'oben links');
  await quit(alva.page);
  await alva.page.getByRole('button', { name: 'An Bodo schicken' }).click();
  await expect(toast(alva.page, 'Bodo ist herausgefordert.')).toBeVisible();

  const page = bodo.page;
  await openDuels(page);
  const listed = await page.request.get('/api/duels', { headers: { 'X-WG-Client': 'web' } });
  const [duel] = ((await listed.json()) as { incoming: { id: number }[] }).incoming;
  await page.evaluate(
    (id) =>
      localStorage.setItem(
        `wg-spiel:duel-${id}`,
        JSON.stringify({ log: 'kaputt', score: 7, done: true }),
      ),
    duel!.id,
  );
  await page.getByRole('button', { name: /^Spielen gegen Alva / }).click();
  const dialog = page.getByRole('dialog', { name: 'Duell gegen Alva' });
  await dialog.getByRole('button', { name: 'Erneut abschicken' }).click();
  await expect(dialog.getByRole('alert')).toHaveText(
    'Dieses Spiel ließ sich nicht auswerten. Spiel es noch einmal.',
  );
  await expect(dialog.getByRole('button', { name: 'Spielen' })).toBeFocused();
  await page.keyboard.press('Enter');
  await placeIn(page, 'oben links');
  await quit(page);
  await expect(page.getByRole('dialog', { name: 'Duell-Ergebnis' })).toBeVisible();
});

test('200 % Schrift: Name, Punkte und „Beenden“ überlappen nicht @handy', async ({ newFlat }) => {
  const { alva } = await flat(newFlat);
  const page = alva.page;
  await openDuels(page);
  await tile(page).click();
  await game(page).getByRole('button', { name: 'Üben' }).click();
  await expect(pieces(page)).toBeVisible();
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: 844 });
    const box = async (selector: string) => (await game(page).locator(selector).boundingBox())!;
    const name = await box('.wg-game__name h2');
    const points = await box('.wg-game__score');
    const button = await box('.wg-game__bar button');
    expect(points.y).toBeGreaterThanOrEqual(name.y + name.height);
    expect(points.x + points.width).toBeLessThanOrEqual(button.x);
    expect(button.x + button.width).toBeLessThanOrEqual(width);
    // Eine Zeile: Der Name bricht nicht mitten im Wort.
    const lineHeight = await game(page)
      .locator('.wg-game__name h2')
      .evaluate((h2) => parseFloat(getComputedStyle(h2).lineHeight));
    expect(name.height).toBeLessThan(lineHeight * 1.5);
  }
});

test('Trödelschlacht bei 200 % Schrift: das Feld behält 45 % der Bühne @handy', async ({
  newFlat,
}) => {
  const { alva } = await flat(newFlat);
  const page = alva.page;
  await openDuels(page);
  await page.getByRole('button', { name: /Trödelschlacht Figuren/ }).click();
  const market = page.getByRole('dialog', { name: 'Trödelschlacht' });
  await market.getByRole('button', { name: 'Üben' }).click();
  await expect(market.getByRole('application')).toBeVisible();
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  for (const [width, height] of [
    [320, 568],
    [360, 640],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(async () => {
        const field = (await market.getByRole('application').boundingBox())!;
        const stage = (await page.locator('.wg-game__stage').boundingBox())!;
        return field.height / stage.height;
      })
      .toBeGreaterThanOrEqual(0.45);
    // Die Namen bleiben für Vorlesehilfen.
    await expect(market.getByRole('button', { name: /[a-z].*, \d Kleingeld/ })).toHaveCount(3);
  }
});

test('axe: Duelle-Seite, Spiel-Dialog und Spielrahmen @handy', async ({ newFlat }) => {
  const { alva } = await flat(newFlat);
  const page = alva.page;
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await openDuels(page);
    await expectNoSevereAxe(page, `Duelle (${scheme})`);
    await tile(page).click();
    await expect(game(page).getByRole('button', { name: 'Üben' })).toBeVisible();
    await expectNoSevereAxe(page, `Spiel-Dialog (${scheme})`);
    await game(page).getByRole('button', { name: 'Üben' }).click();
    await expect(pieces(page)).toBeVisible();
    await expectNoSevereAxe(page, `Spielrahmen (${scheme})`);
  }
});

test('Endspiel üben mit der Tastatur: zwei Züge, beenden, axe @handy', async ({ newFlat }) => {
  const { alva } = await flat(newFlat);
  const page = alva.page;
  await openDuels(page);
  await page.getByRole('button', { name: /Endspiel Schach/ }).click();
  const chess = page.getByRole('dialog', { name: 'Endspiel' });
  // Immer dieselbe Startlage: Ein Schachgebot würde sonst zufällig den Text der Leiste ändern.
  await page.evaluate(() => {
    Math.random = () => 25.5 / 2 ** 32;
  });
  await chess.getByRole('button', { name: 'Üben' }).click();
  await expect(chess.getByRole('grid')).toBeVisible();
  await expectNoSevereAxe(page, 'Endspiel');

  // Erster Zug per Klick ein Feld nach vorn, der zweite mit der Tastatur.
  await chess.getByRole('gridcell', { name: /^a6,/ }).click();
  await chess.getByRole('gridcell', { name: /^a7,/ }).click();
  await expect(chess.getByText('Noch 11 Züge')).toBeVisible();
  await expect(chess.getByRole('gridcell', { name: /letzter Zug/ })).toHaveCount(2);
  await moveByKeyboard(page);
  await expect(chess.getByText('Noch 10 Züge')).toBeVisible();
  await chess.getByRole('button', { name: 'Beenden' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('Fallobst üben mit der Tastatur: ein Schuss, beenden, axe @handy', async ({ newFlat }) => {
  const { alva } = await flat(newFlat);
  const page = alva.page;
  await openDuels(page);
  await page.getByRole('button', { name: /Fallobst Obst/ }).click();
  const garden = page.getByRole('dialog', { name: 'Fallobst' });
  await garden.getByRole('button', { name: 'Üben' }).click();
  const sling = garden.getByRole('application');
  await expect(sling).toBeVisible();
  await expectNoSevereAxe(page, 'Fallobst');
  await sling.press('ArrowUp');
  await expect(garden.getByText('Winkel 36 Grad, Kraft 70')).toBeAttached();
  await sling.press('Enter');
  await expect(garden.getByText('Noch 4 Schuss')).toBeVisible();
  await expect(garden.getByText(/^Schuss 1: /)).toBeAttached({ timeout: 15_000 });
  await garden.getByRole('button', { name: 'Beenden' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('Fallobst als Duell: die Punkte im Browser sind die nachgerechneten @handy', async ({
  newFlat,
}) => {
  const { alva } = await flat(newFlat);
  const page = alva.page;
  await openDuels(page);
  await page.getByRole('button', { name: /Fallobst Obst/ }).click();
  const garden = page.getByRole('dialog', { name: 'Fallobst' });
  await garden.getByRole('button', { name: 'Herausfordern' }).click();
  const started = page.waitForResponse((response) => response.url().endsWith('/api/duels/runs'));
  await page.getByRole('dialog', { name: 'Herausfordern' }).getByRole('button', { name: 'Spielen' }).click();
  const { seed, runId } = (await (await started).json()) as { seed: number; runId: number };

  const sling = garden.getByRole('application');
  const done = garden.getByRole('button', { name: 'Zum Ergebnis' });
  for (let shot = 1; shot <= 5 && !(await done.isVisible()); shot += 1) {
    await sling.press('Enter');
    await expect(garden.getByText(new RegExp(`^Schuss ${shot}: `))).toBeAttached({
      timeout: 15_000,
    });
  }
  await expect(done).toBeVisible();
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!) as { log: string; score: number },
    `wg-spiel:run-${runId}`,
  );
  expect(saved.score).toBe(score(seed, saved.log));
  await done.click();
  const form = page.getByRole('dialog', { name: 'Herausfordern' });
  await expect(form.locator('.wg-score b')).toHaveText(String(saved.score));
  await form.getByRole('button', { name: 'An Bodo schicken' }).click();
  await expect(toast(page, 'Bodo ist herausgefordert.')).toBeVisible();
});

test('Überschlag als Duell mit der Tastatur: Punkte wie nachgerechnet, axe @handy', async ({
  newFlat,
}) => {
  const { alva } = await flat(newFlat);
  const page = alva.page;
  await openDuels(page);
  await page.getByRole('button', { name: /Überschlag Mit/ }).click();
  const track = page.getByRole('dialog', { name: 'Überschlag' });
  await track.getByRole('button', { name: 'Herausfordern' }).click();
  const started = page.waitForResponse((response) => response.url().endsWith('/api/duels/runs'));
  await page.getByRole('dialog', { name: 'Herausfordern' }).getByRole('button', { name: 'Spielen' }).click();
  const { seed, runId } = (await (await started).json()) as { seed: number; runId: number };

  const surface = track.getByRole('application');
  await expect(surface).toBeFocused();
  await expect(track.getByText(/^Halten gibt Gas/)).toBeVisible();
  await expectNoSevereAxe(page, 'Überschlag');
  // Dauergas endet früher oder später auf dem Dach oder in einer Lücke.
  const done = track.getByRole('button', { name: 'Zum Ergebnis' });
  await page.keyboard.down('Space');
  await expect(done).toBeVisible({ timeout: 60_000 });
  await page.keyboard.up('Space');
  // Die eben noch gehaltene Taste hat nichts weiter ausgelöst.
  await expect(done).toBeFocused();
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!) as { log: string; score: number },
    `wg-spiel:run-${runId}`,
  );
  expect(saved.score).toBeGreaterThan(0);
  expect(saved.score).toBe(rideScore(seed, saved.log));
  await done.press('Enter');
  const form = page.getByRole('dialog', { name: 'Herausfordern' });
  await expect(form.locator('.wg-score b')).toHaveText(String(saved.score));
  await form.getByRole('button', { name: 'An Bodo schicken' }).click();
  await expect(toast(page, 'Bodo ist herausgefordert.')).toBeVisible();
});

/** Irgendeine Figur mit einem stillen Zug suchen und ziehen, nur mit Tasten. */
async function moveByKeyboard(page: Page) {
  const fields = page.getByRole('gridcell');
  const own = page.getByRole('gridcell', { name: /, weiß/ });
  for (const label of await own.evaluateAll((all) => all.map((f) => f.getAttribute('aria-label')!))) {
    const square = label.split(',')[0]!;
    await fields.and(page.locator(`[aria-label^="${square},"]`)).press('Enter');
    const targets = fields.and(page.locator('[aria-label$="möglich"]'));
    if ((await targets.count()) === 0) continue;
    await targets.first().press('Enter');
    return;
  }
  throw new Error('Kein Zug möglich');
}

test('Trödelschlacht als Duell mit der Tastatur: Punkte wie nachgerechnet, axe @handy', async ({
  newFlat,
}) => {
  const { alva } = await flat(newFlat);
  const page = alva.page;
  await openDuels(page);
  await page.getByRole('button', { name: /Trödelschlacht Figuren/ }).click();
  const market = page.getByRole('dialog', { name: 'Trödelschlacht' });
  await market.getByRole('button', { name: 'Herausfordern' }).click();
  const started = page.waitForResponse((response) => response.url().endsWith('/api/duels/runs'));
  await page.getByRole('dialog', { name: 'Herausfordern' }).getByRole('button', { name: 'Spielen' }).click();
  const { seed, runId } = (await (await started).json()) as { seed: number; runId: number };

  const field = market.getByRole('application');
  await expect(field).toBeFocused();
  await expect(market.getByText('Karte wählen, dann auf deinen Tisch tippen.')).toBeVisible();
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await expect(market.getByText(/ gesetzt\.$/)).toBeAttached();
  await expect(market.getByText('1:58')).toBeVisible({ timeout: 10_000 });
  await expectNoSevereAxe(page, 'Trödelschlacht');
  await market.getByRole('button', { name: 'Beenden' }).press('Enter');
  const question = page.getByRole('dialog', { name: /beenden\?$/ });
  await expect(question).toBeVisible();
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!) as { log: string; score: number },
    `wg-spiel:run-${runId}`,
  );
  expect(saved.score).toBe(marketScore(seed, saved.log));
  await question.getByRole('button', { name: 'Beenden' }).press('Enter');
  const form = page.getByRole('dialog', { name: 'Herausfordern' });
  await expect(form.locator('.wg-score b')).toHaveText(String(saved.score));
  await form.getByRole('button', { name: 'An Bodo schicken' }).click();
  await expect(toast(page, 'Bodo ist herausgefordert.')).toBeVisible();
});
