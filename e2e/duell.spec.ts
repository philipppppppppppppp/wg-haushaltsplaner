/*
 * Duell um Aufgaben (US-F3-1 bis US-F3-3): herausfordern, spielen, ablehnen, zurückziehen,
 * Verfall und Abwesenheit mit zwei Personen in eigenen Browserfenstern.
 */
import type { Page } from '@playwright/test';
import {
  checkOff,
  createTask,
  expect,
  findTask,
  markAway,
  navLink,
  offerSwap,
  taskCard,
  test,
  toast,
  type Person,
  type TaskInfo,
} from './support.js';

const ROUNDS = [1, 2, 3];

type Moves = readonly ['Stein' | 'Papier' | 'Schere', ...('Stein' | 'Papier' | 'Schere')[]];

/** „Duelle“ öffnen; am Handy führt der Weg über „Mehr“. */
async function openDuels(page: Page) {
  if (page.viewportSize()!.width < 760) {
    await navLink(page, 'Mehr').click();
    await page.getByRole('link', { name: /Zu den Duellen/ }).click();
  } else {
    await navLink(page, 'Duelle').click();
  }
  await expect(page.getByRole('heading', { level: 1, name: 'Duelle' })).toBeVisible();
}

async function pickStake(page: Page, title: string) {
  const select = page.getByRole('dialog').getByLabel('Dein Einsatz');
  const value = await select.locator('option', { hasText: title }).getAttribute('value');
  await select.selectOption(value!);
}

async function pickMoves(page: Page, moves: Moves) {
  for (const round of ROUNDS) {
    const group = page.getByRole('dialog').getByRole('group', { name: `Runde ${round}` });
    // Die unsichtbare Auswahlschaltfläche liegt über der ganzen Kachel.
    await group.getByRole('radio', { name: moves[round - 1]! }).check();
  }
}

async function challenge(from: Person, to: Person, stake: string, moves: Moves) {
  const page = from.page;
  await page.goto('/');
  await openDuels(page);
  await page.getByRole('button', { name: 'Herausfordern' }).click();
  const dialog = page.getByRole('dialog', { name: 'Herausfordern' });
  await dialog.getByRole('radio', { name: 'Schere, Stein, Papier' }).check();
  await dialog.getByLabel('Gegen wen?').selectOption({ label: to.name });
  await pickStake(page, stake);
  await pickMoves(page, moves);
  await dialog.getByRole('button', { name: 'Herausfordern' }).click();
  await expect(toast(page, `${to.name} ist herausgefordert.`)).toBeVisible();
}

const playButton = (page: Page, from: string) =>
  page.getByRole('button', { name: new RegExp(`^Spielen gegen ${from} `) });

/** Spielt die offene Herausforderung und gibt den Ergebnisdialog zurück. */
async function play(person: Person, from: Person, stake: string, moves: Moves) {
  const page = person.page;
  await page.goto('/');
  await openDuels(page);
  await playButton(page, from.name).click();
  await pickStake(page, stake);
  await pickMoves(page, moves);
  await page.getByRole('dialog').getByRole('button', { name: 'Spielen' }).click();
  return page.getByRole('dialog', { name: 'Duell-Ergebnis' });
}

/** Beide Ansichten und der Server nennen dieselbe zuständige Person, die Fälligkeit bleibt. */
async function expectAssignee(people: Person[], before: TaskInfo, assignee: Person) {
  for (const person of people) {
    await person.page.goto('/wg-plan');
    const shown = person === assignee ? 'Du' : assignee.name;
    await expect(taskCard(person.page, before.title).locator('.wg-person b')).toHaveText(shown);
    const now = await findTask(person, before.title);
    expect(now.assignee.id).toBe(assignee.userId);
    expect(now.dueDate).toBe(before.dueDate);
  }
}

/** Zwei Personen mit je einer Aufgabe: „Küche wischen“ (Alva), „Bad putzen“ (Bodo). */
async function duelFlat(newFlat: (names: string[]) => Promise<Person[]>) {
  const [alva, bodo] = (await newFlat(['Alva', 'Bodo'])) as [Person, Person];
  const kitchen = await createTask(alva, 'Küche wischen', alva);
  const bath = await createTask(bodo, 'Bad putzen', bodo);
  return { alva, bodo, kitchen, bath };
}

/** Nach dem Spielen: „Verlauf ansehen“ zeigt alle Züge beider Seiten. */
async function expectHistory(person: Person, result: string, moves: string[]) {
  const page = person.page;
  await page.goto('/duelle');
  await page.getByRole('button', { name: new RegExp(`^Ansehen: .*${result}`) }).click();
  const dialog = page.getByRole('dialog', { name: 'Duell-Ergebnis' });
  const rounds = dialog.getByRole('listitem').filter({ hasText: 'Runde' });
  await expect(rounds).toHaveCount(3);
  for (const [index, text] of moves.entries()) await expect(rounds.nth(index)).toContainText(text);
  await dialog.getByRole('button', { name: 'Fertig' }).click();
  await expect(dialog).toBeHidden();
}

test('herausfordern und gewinnen: der Einsatz von Alva geht an Bodo @handy', async ({
  newFlat,
}) => {
  const { alva, bodo, kitchen, bath } = await duelFlat(newFlat);
  await challenge(alva, bodo, 'Küche wischen', ['Stein', 'Stein', 'Stein']);

  // Die Anfrage steht auch auf „Mein Plan“ und zählt in der Navigation.
  await bodo.page.goto('/');
  await expect(playButton(bodo.page, 'Alva')).toBeVisible();

  const result = await play(bodo, alva, 'Bad putzen', ['Schere', 'Schere', 'Papier']);
  // Alva gewinnt 2:1, Bodo übernimmt ihren Einsatz.
  await expect(result.getByRole('heading', { name: 'Knapp verloren' })).toBeVisible();
  await expect(result).toContainText('2:1. „Küche wischen“ geht an dich.');
  await result.getByRole('button', { name: 'Fertig' }).click();

  await expectAssignee([alva, bodo], kitchen, bodo);
  await expectAssignee([alva, bodo], bath, bodo);
  await expectHistory(alva, 'Du gewinnst 2:1', ['Stein', 'Stein', 'Stein']);
  await expectHistory(bodo, 'Alva gewinnt 2:1', ['Schere', 'Schere', 'Papier']);
});

test('herausfordern und verlieren: der Einsatz von Bodo geht an Alva @handy', async ({
  newFlat,
}) => {
  const { alva, bodo, kitchen, bath } = await duelFlat(newFlat);
  await challenge(alva, bodo, 'Küche wischen', ['Schere', 'Schere', 'Schere']);
  // Gleiche Züge sind unentschieden, die eine gewonnene Runde reicht (1:0).
  const result = await play(bodo, alva, 'Bad putzen', ['Stein', 'Schere', 'Schere']);
  await expect(result.getByRole('heading', { name: 'Gewonnen' })).toBeVisible();
  await expect(result).toContainText('1:0. „Bad putzen“ geht an Alva.');
  await result.getByRole('button', { name: 'Fertig' }).click();

  await expectAssignee([alva, bodo], bath, alva);
  await expectAssignee([alva, bodo], kitchen, alva);
});

test('unentschieden: alles bleibt, andere Angebote zu den Einsätzen verfallen (R6)', async ({
  newFlat,
}) => {
  const { alva, bodo, kitchen, bath } = await duelFlat(newFlat);
  await offerSwap(alva, bodo, kitchen);
  await challenge(alva, bodo, 'Küche wischen', ['Stein', 'Stein', 'Stein']);
  const result = await play(bodo, alva, 'Bad putzen', ['Papier', 'Schere', 'Stein']);
  await expect(result.getByRole('heading', { name: 'Unentschieden' })).toBeVisible();
  await expect(result).toContainText('1:1. Alles bleibt, wie es ist.');
  await result.getByRole('button', { name: 'Fertig' }).click();

  await expectAssignee([alva, bodo], kitchen, alva);
  await expectAssignee([alva, bodo], bath, bodo);
  await bodo.page.goto('/tausch');
  await expect(bodo.page.getByRole('button', { name: /^Angebot von Alva/ })).toHaveCount(0);
});

test('offenes Duell: die Gegenperson sieht die Züge weder auf der Seite noch im Netz', async ({
  newFlat,
}) => {
  const { alva, bodo } = await duelFlat(newFlat);
  const bodies: { url: string; body: string }[] = [];
  const pending: Promise<void>[] = [];
  for (const person of [alva, bodo]) {
    person.page.on('response', (response) => {
      if (!response.url().includes('/api/')) return;
      pending.push(
        response.text().then(
          (body) => void bodies.push({ url: response.url(), body }),
          () => undefined, // Antworten ohne Inhalt oder nach Seitenwechsel
        ),
      );
    });
  }
  await challenge(alva, bodo, 'Küche wischen', ['Stein', 'Papier', 'Schere']);

  for (const path of ['/', '/duelle', '/wg-plan', '/tausch', '/mehr']) {
    await bodo.page.goto(path);
    await bodo.page.waitForLoadState('networkidle');
  }
  await bodo.page.goto('/duelle');
  await playButton(bodo.page, 'Alva').click();
  const dialog = bodo.page.getByRole('dialog', { name: 'Duell gegen Alva' });
  await expect(dialog.getByRole('radio')).toHaveCount(9);
  await expect(dialog.getByRole('radio', { checked: true })).toHaveCount(0);

  // Zur Sicherheit auch die Listen ohne Oberfläche abfragen.
  for (const url of ['/api/duels', '/api/overview']) {
    const response = await bodo.page.request.get(url);
    expect(response.ok()).toBe(true);
    bodies.push({ url, body: await response.text() });
  }
  await Promise.all(pending);
  expect(bodies.some(({ url, body }) => url.includes('/api/duels') && body.includes('"open"'))).toBe(
    true,
  );
  expect(bodies.filter(({ body }) => /rock|paper|scissors|moves|rounds/i.test(body))).toEqual([]);
});

test('ablehnen und zurückziehen: nichts ändert sich, beides steht im Verlauf', async ({
  newFlat,
}) => {
  const { alva, bodo, kitchen } = await duelFlat(newFlat);
  await challenge(alva, bodo, 'Küche wischen', ['Stein', 'Stein', 'Stein']);
  await bodo.page.goto('/duelle');
  await bodo.page.getByRole('button', { name: /^Ablehnen: Duell von Alva/ }).click();
  await expect(toast(bodo.page, 'Duell abgelehnt.')).toBeVisible();
  await expect(playButton(bodo.page, 'Alva')).toHaveCount(0);
  await expect(bodo.page.getByText(/^Abgelehnt,/)).toBeVisible();

  await challenge(alva, bodo, 'Küche wischen', ['Papier', 'Papier', 'Papier']);
  await alva.page.getByRole('button', { name: /^Zurückziehen: Duell gegen Bodo/ }).click();
  await expect(toast(alva.page, 'Duell zurückgezogen.')).toBeVisible();
  await expect(alva.page.getByText('Keine offenen Herausforderungen von dir.')).toBeVisible();
  await expect(alva.page.getByText(/^Zurückgezogen,/)).toBeVisible();
  await bodo.page.goto('/duelle');
  await expect(bodo.page.getByRole('heading', { name: 'Für dich offen' })).toHaveCount(0);
  await expectAssignee([alva, bodo], kitchen, alva);
});

test('Abhaken lässt das Duell verfallen, auch bei schon offenem Spiel-Dialog (R5)', async ({
  newFlat,
}) => {
  const { alva, bodo, bath } = await duelFlat(newFlat);
  await challenge(alva, bodo, 'Küche wischen', ['Stein', 'Stein', 'Stein']);
  await bodo.page.goto('/duelle');
  await playButton(bodo.page, 'Alva').click();
  await pickStake(bodo.page, 'Bad putzen');
  await pickMoves(bodo.page, ['Papier', 'Papier', 'Papier']);

  await alva.page.goto('/');
  await checkOff(alva.page, 'Küche wischen').click();
  await expect(toast(alva.page, /Erledigt/)).toBeVisible();

  const dialog = bodo.page.getByRole('dialog', { name: 'Duell gegen Alva' });
  await dialog.getByRole('button', { name: 'Spielen' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Dieses Duell gilt nicht mehr.');
  await dialog.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(playButton(bodo.page, 'Alva')).toHaveCount(0);
  await expect(bodo.page.getByText(/^Verfallen,/)).toBeVisible();
  expect((await findTask(bodo, bath.title)).assignee.id).toBe(bodo.userId);
});

test('vom Plan aus herausfordern mit „Zufällig wählen“ (AK-F3-1a) @handy', async ({ newFlat }) => {
  const { alva, bodo } = await duelFlat(newFlat);
  await alva.page.goto('/');
  await alva.page.getByRole('button', { name: 'Um Küche wischen duellieren' }).click();
  const dialog = alva.page.getByRole('dialog', { name: 'Herausfordern' });
  await expect(dialog.getByLabel('Dein Einsatz').locator('option:checked')).toContainText(
    'Küche wischen',
  );
  await dialog.getByRole('radio', { name: 'Schere, Stein, Papier' }).check();
  await dialog.getByRole('button', { name: 'Zufällig wählen' }).click();
  // Das Spiel und drei Züge.
  await expect(dialog.getByRole('radio', { checked: true })).toHaveCount(4);
  await dialog.getByRole('button', { name: 'Herausfordern' }).click();
  await expect(toast(alva.page, 'Bodo ist herausgefordert.')).toBeVisible();
  await bodo.page.goto('/duelle');
  await expect(playButton(bodo.page, 'Alva')).toBeVisible();
});

test('Abwesende sind nicht wählbar (R4)', async ({ newFlat }) => {
  const [alva, bodo, cleo] = (await newFlat(['Alva', 'Bodo', 'Cleo'])) as [Person, Person, Person];
  await createTask(alva, 'Küche wischen', alva);
  markAway(bodo.userId);
  await alva.page.goto('/duelle');
  await alva.page.getByRole('button', { name: 'Herausfordern' }).click();
  const opponent = alva.page.getByRole('dialog').getByLabel('Gegen wen?');
  await expect(opponent.locator('option', { hasText: 'Bodo (gerade weg)' })).toBeDisabled();
  await expect(opponent.locator('option:checked')).toHaveText(cleo.name);
});

test.describe('mit Bewegung', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  test('die Aufdeckung lässt sich überspringen; „Bewegung reduzieren“ zeigt sofort Text', async ({
    newFlat,
  }) => {
    const { alva, bodo } = await duelFlat(newFlat);
    await challenge(alva, bodo, 'Küche wischen', ['Stein', 'Stein', 'Stein']);
    await bodo.page.emulateMedia({ reducedMotion: 'no-preference' });
    const moving = await play(bodo, alva, 'Bad putzen', ['Papier', 'Papier', 'Papier']);
    await moving.getByRole('button', { name: 'Animation überspringen' }).click();
    await expect(moving.getByRole('button', { name: 'Fertig' })).toBeFocused();
    await expect(moving.getByRole('button', { name: 'Animation überspringen' })).toHaveCount(0);
    await moving.getByRole('button', { name: 'Fertig' }).click();

    await alva.page.emulateMedia({ reducedMotion: 'reduce' });
    await alva.page.goto('/duelle');
    await alva.page.getByRole('button', { name: /^Ansehen: / }).click();
    const still = alva.page.getByRole('dialog', { name: 'Duell-Ergebnis' });
    await expect(still.getByRole('button', { name: 'Animation überspringen' })).toHaveCount(0);
    await expect(still.getByRole('heading', { name: 'Knapp verloren' })).toBeVisible();
    await expect(still).toContainText('3:0. „Bad putzen“ geht an dich.');
    const animations = await still.evaluate(
      (element) => element.getAnimations({ subtree: true }).length,
    );
    expect(animations).toBe(0);
  });
});
