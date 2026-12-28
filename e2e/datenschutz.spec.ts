/*
 * Datenauskunft und Konto löschen (US-D-1, US-D-2) gegen den echten Server, inklusive der
 * heruntergeladenen Datei und der Folgen für die Abrechnung der anderen.
 */
import { readFile } from 'node:fs/promises';
import {
  addItem,
  balances,
  call,
  createExpense,
  createTask,
  expect,
  findTask,
  PASSWORD,
  test,
  toast,
  type Person,
} from './support.js';

const headers = { 'X-WG-Client': 'web' };

test('Auskunft ansehen und als Datei laden: eigene Daten, nichts Fremdes @handy', async ({
  newFlat,
}) => {
  const [alva, bodo] = (await newFlat(['Alva', 'Bodo'])) as [Person, Person];
  await createTask(alva, 'Bad putzen', alva);
  await createExpense(alva, [alva, bodo], { amountCents: 1000, title: 'Wocheneinkauf' });
  await addItem(alva, 'Haferflocken');
  // AK-D-1b: Bodo fordert heraus; seine verdeckten Züge dürfen nirgends stehen.
  const stake = await createTask(bodo, 'Fenster putzen', bodo);
  const challenge = await bodo.page.request.post('/api/duels', {
    headers,
    data: { opponentId: alva.userId, stakeTaskId: stake.id, moves: ['rock', 'paper', 'scissors'] },
  });
  expect(challenge.status()).toBe(201);
  const duel = (await challenge.json()) as { id: number };

  const page = alva.page;
  await page.goto('/mehr');
  await page.getByRole('link', { name: /^Datenschutz/ }).click();
  // AK-D-1c
  await expect(page.getByRole('heading', { name: 'Was wir speichern' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Keine Werbung, kein Tracking' })).toBeVisible();

  // AK-D-1a: lesbar, kopierbar, als Datei.
  await page.getByRole('button', { name: 'Meine Daten ansehen' }).click();
  const dialog = page.getByRole('dialog', { name: 'Meine Daten' });
  await expect(dialog).toContainText(alva.email);
  await dialog.locator('summary', { hasText: 'Ausgaben' }).click();
  await expect(dialog).toContainText('Wocheneinkauf');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await dialog.getByRole('button', { name: 'Kopieren' }).click();
  await expect(toast(page, 'Daten kopiert.')).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());

  const download = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Als Datei laden' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^wg-planer-daten-\d{4}-\d{2}-\d{2}\.json$/);
  const text = await readFile(await file.path(), 'utf8');
  const data = JSON.parse(text) as Record<string, unknown> & {
    account: { name: string; email: string; role: string };
    wg: { name: string };
    exportedAt: string;
    duels: object[];
  };
  // Kopie und Datei haben denselben Inhalt bis auf den Zeitpunkt des Abrufs.
  expect(JSON.parse(copied)).toMatchObject({ account: data.account, wg: data.wg });
  expect(data.account).toMatchObject({ name: 'Alva', email: alva.email, role: 'admin' });
  expect(data.wg.name).toBe('WG Prüfstand');
  expect(data.exportedAt).toBeTruthy();
  for (const word of ['Bad putzen', 'Wocheneinkauf', 'Haferflocken']) expect(text).toContain(word);
  // AK-D-1b: Das offene Duell steht im Export, aber ohne Züge. Sonst prüfte die Suche nach Zügen nichts.
  expect(data.duels).toMatchObject([
    { id: duel.id, status: 'open', challenger: { id: bodo.userId }, result: null },
  ]);
  expect(JSON.stringify(data.duels)).not.toMatch(/moves|rounds|rock|paper|scissors/i);
  // AK-D-1b: keine fremde E-Mail, kein Passwort, kein Token, keine verdeckten Züge.
  expect(text).not.toContain(bodo.email);
  expect(text).not.toContain(PASSWORD);
  expect(text).not.toMatch(/password_?hash|"token"|scrypt|"moves"|"rock"|"scissors"/i);
});

test('Konto löschen: falsches Passwort tut nichts, richtiges lässt „Ehemaliges Mitglied“ zurück @handy', async ({
  newFlat,
}) => {
  const [alva, bodo] = (await newFlat(['Alva', 'Bodo'])) as [Person, Person];
  await createTask(alva, 'Bad putzen', bodo);
  await createExpense(bodo, [alva, bodo], { amountCents: 2000, title: 'Grillabend' });
  const page = bodo.page;
  await page.goto('/datenschutz');
  await page.getByRole('button', { name: 'Konto löschen' }).click();
  const dialog = page.getByRole('dialog', { name: 'Konto endgültig löschen?' });
  // AK-D-2d: Vorher steht, dass es nicht rückgängig geht.
  await expect(dialog).toContainText('Das lässt sich nicht rückgängig machen.');
  const submit = dialog.getByRole('button', { name: 'Konto endgültig löschen' });

  // AK-D-2a: falsches Passwort, 403 am Feld, nichts gelöscht.
  await dialog.getByLabel('Dein Passwort').fill('falsch-falsch-1');
  await submit.click();
  await expect(dialog.getByLabel('Dein Passwort')).toHaveAttribute('aria-invalid', 'true');
  await expect(dialog.getByText(/stimmt nicht/)).toBeVisible();
  expect((await page.request.get('/api/auth/me')).status()).toBe(200);
  expect((await findTask(alva, 'Bad putzen')).assignee.id).toBe(bodo.userId);

  await dialog.getByLabel('Dein Passwort').fill(PASSWORD);
  await submit.click();
  await expect(page.getByRole('status').filter({ hasText: 'Dein Konto ist gelöscht.' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Willkommen zurück' })).toBeVisible();
  // AK-D-2d: Mit den alten Daten geht nichts mehr.
  const again = await page.request.post('/api/auth/login', {
    headers,
    data: { email: bodo.email, password: PASSWORD },
  });
  expect(again.status()).toBe(401);

  // AK-D-2c: Aufgabe geht an Alva, die Ausgabe bleibt unter „Ehemaliges Mitglied“.
  expect((await findTask(alva, 'Bad putzen')).assignee.id).toBe(alva.userId);
  await alva.page.goto('/kosten?ansicht=ausgaben');
  await expect(alva.page.getByRole('button', { name: /Grillabend/ })).toContainText(
    'Ehemaliges Mitglied',
  );
  await alva.page.goto('/kosten?ansicht=ausgleich');
  await expect(alva.page.locator('.wg-balance').filter({ hasText: 'Ehemaliges Mitglied' })).toContainText(
    'bekommt 10,00 €',
  );
  expect(await balances(alva)).toEqual([-1000, 1000]);
  const { balances: rows } = await call<{ balances: { person: { name: string } }[] }>(
    alva.page,
    'get',
    '/api/settlement',
  );
  expect(rows.map((row) => row.person.name)).not.toContain('Bodo');
});
