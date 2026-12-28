/*
 * Anwesenheit (US-F7-1, US-F7-2) gegen den echten Server: eintragen, verteilen, Übersicht, löschen
 * mit Rückgängig und die Wirkung auf Tausch, Duell, Zuteilung und Rotation.
 */
import type { Page } from '@playwright/test';
import {
  call,
  checkOff,
  createTask,
  expect,
  findTask,
  navLink,
  taskCard,
  test,
  toast,
  type Person,
} from './support.js';

/** „Heute“ sagt der Server, damit ein Lauf um Mitternacht nicht an zwei Uhren scheitert. */
const serverToday = async (person: Person) =>
  (await call<{ today: string }>(person.page, 'get', '/api/absences')).today;

const plusDays = (day: string, days: number) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

/** Am Handy führt der Weg über „Mehr“ (wie für echte Personen). */
async function openPresence(page: Page) {
  if (page.viewportSize()!.width < 760) {
    await navLink(page, 'Mehr').click();
    await page.getByRole('link', { name: /Zur Anwesenheit/ }).click();
  } else {
    await navLink(page, 'Anwesenheit').click();
  }
  await expect(page.getByRole('heading', { level: 1, name: 'Anwesenheit' })).toBeVisible();
}

const assignee = (page: Page, title: string) => taskCard(page, title).locator('.wg-person b');

const awayCard = (page: Page) =>
  page.locator('section').filter({ has: page.getByRole('heading', { name: 'Wer ist weg?' }) });

const timelineRow = (page: Page, name: string) =>
  page.getByRole('table').getByRole('row', { name: new RegExp(name) });

test('eintragen verteilt die Aufgaben, löschen mit Rückgängig, Fremdes bleibt gesperrt @handy', async ({
  newFlat,
}) => {
  const [alva, bodo, cleo] = (await newFlat(['Alva', 'Bodo', 'Cleo'])) as [Person, Person, Person];
  await createTask(alva, 'Bad putzen', alva);
  await createTask(alva, 'Flur saugen', alva);
  await createTask(bodo, 'Müll rausbringen', bodo);
  const today = await serverToday(alva);
  const page = alva.page;
  await page.goto('/');
  await openPresence(page);
  await expect(page.getByRole('heading', { name: 'Alle sind da' })).toBeVisible();

  // AK-F7-1a: Grund aus den Vorschlägen, Zeitraum heute (vorbelegt).
  await page.getByRole('button', { name: 'Abwesenheit eintragen' }).click();
  const dialog = page.getByRole('dialog', { name: 'Abwesenheit eintragen' });
  await expect(dialog.getByLabel('Von')).toHaveValue(today);
  await dialog.getByRole('button', { name: 'Urlaub' }).click();
  await dialog.getByRole('button', { name: 'Eintragen' }).click();
  // AK-F7-2a: Die Meldung nennt die Anzahl.
  await expect(toast(page, 'Eingetragen. 2 Aufgaben wurden neu verteilt.')).toBeVisible();

  // AK-F7-1d: Übersicht mit 21 Tagen, „weg“ nur heute und als Text.
  await expect(page.getByRole('table').getByRole('columnheader')).toHaveCount(22);
  await expect(timelineRow(page, 'Alva').getByRole('cell', { name: 'weg: Urlaub' })).toHaveCount(1);
  await expect(timelineRow(page, 'Bodo').getByRole('cell', { name: 'da' })).toHaveCount(21);
  const remove = page.getByRole('button', { name: /^Abwesenheit von Alva löschen/ });
  await expect(remove).toBeVisible();

  // AK-F7-2a, R3: Die erste Aufgabe geht an Cleo (hat keine), die zweite an Bodo (Gleichstand).
  await navLink(page, 'WG-Plan').click();
  await expect(assignee(page, 'Bad putzen')).toHaveText('Cleo');
  await expect(assignee(page, 'Flur saugen')).toHaveText('Bodo');
  await expect(assignee(page, 'Müll rausbringen')).toHaveText('Bodo');

  // „Wer ist weg?“ auf Mein Plan (AK-F1-2d), auch bei den anderen.
  await bodo.page.goto('/');
  await expect(awayCard(bodo.page)).toContainText('Alva, Urlaub');
  await expect(awayCard(bodo.page)).toContainText('gerade weg');

  // AK-F7-1b, 1c: Mitglied wählt keine Person, sieht keinen Löschknopf, der Server lehnt ab.
  await cleo.page.goto('/');
  await openPresence(cleo.page);
  await expect(cleo.page.getByRole('button', { name: /Abwesenheit von Alva löschen/ })).toHaveCount(0);
  await cleo.page.getByRole('button', { name: 'Abwesenheit eintragen' }).click();
  await expect(cleo.page.getByRole('dialog').getByLabel('Von')).toBeVisible();
  await expect(cleo.page.getByRole('dialog').getByLabel('Wer?')).toHaveCount(0);
  await cleo.page.keyboard.press('Escape');
  const { absences } = await call<{ absences: { id: number }[] }>(cleo.page, 'get', '/api/absences');
  const headers = { 'X-WG-Client': 'web' };
  const foreign = await cleo.page.request.delete(`/api/absences/${absences[0]!.id}`, { headers });
  expect(foreign.status()).toBe(403);
  const forOther = await cleo.page.request.post('/api/absences', {
    headers,
    data: { userId: bodo.userId, from: today, to: today },
  });
  expect(forOther.status()).toBe(403);

  // AK-F7-1c, R10: Nachfrage, „Abbrechen“ vorausgewählt, löschen, rückgängig.
  await openPresence(page);
  await remove.click();
  const confirm = page.getByRole('dialog', { name: 'Abwesenheit löschen?' });
  await expect(confirm.getByRole('button', { name: 'Abbrechen' })).toBeFocused();
  await confirm.getByRole('button', { name: 'Löschen' }).click();
  await expect(toast(page, 'Abwesenheit gelöscht.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Alle sind da' })).toBeVisible();
  await toast(page, 'Abwesenheit gelöscht.').getByRole('button', { name: 'Rückgängig' }).click();
  await expect(remove).toBeVisible();
  // Löschen und Wiederherstellen verteilen nichts zurück.
  expect((await findTask(alva, 'Bad putzen')).assignee.id).toBe(cleo.userId);
});

test('wer weg ist, bekommt nichts: Tausch, Duell, Zuteilung und Rotation (AK-F7-2b, 2c, 2d) @handy', async ({
  newFlat,
}) => {
  const [alva, bodo, cleo] = (await newFlat(['Alva', 'Bodo', 'Cleo'])) as [Person, Person, Person];
  const bath = await createTask(alva, 'Bad putzen', alva);
  const today = await serverToday(alva);
  const inDays = (days: number) => plusDays(today, days);
  const later = await call<{ id: number }>(alva.page, 'post', '/api/tasks', {
    title: 'Fenster putzen',
    intervalDays: 30,
    dueDate: inDays(60),
    assigneeId: bodo.userId,
  });
  const page = alva.page;
  await page.goto('/');
  await openPresence(page);

  // AK-F7-1b: Admin trägt für Bodo ein; zwei überlappende Zeiträume wirken zusammen (AK-F7-2d).
  for (const [from, to] of [
    [today, inDays(5)],
    [inDays(3), inDays(20)],
  ] as const) {
    await page.getByRole('button', { name: 'Abwesenheit eintragen' }).click();
    const dialog = page.getByRole('dialog', { name: 'Abwesenheit eintragen' });
    await dialog.getByLabel('Wer?').selectOption({ label: 'Bodo' });
    await dialog.getByLabel('Von').fill(from);
    await dialog.getByLabel('Bis').fill(to);
    await dialog.getByRole('button', { name: 'Eintragen' }).click();
    await expect(toast(page, 'Eingetragen. Keine Aufgabe musste neu verteilt werden.').first()).toBeVisible();
    await expect(dialog).toBeHidden();
  }
  await expect(timelineRow(page, 'Bodo').getByRole('cell', { name: /^weg: / })).toHaveCount(21);
  // AK-F7-2b: Die Fälligkeit außerhalb bleibt bei Bodo.
  expect((await findTask(alva, 'Fenster putzen')).assignee.id).toBe(bodo.userId);
  expect(later.id).toBeGreaterThan(0);

  // R4, Q-SA-2: Tausch an Bodo scheitert mit Meldung, wer weg ist.
  await page.goto('/tausch');
  await page.getByRole('button', { name: 'Tausch anbieten' }).click();
  const swap = page.getByRole('dialog', { name: 'Tausch anbieten' });
  await swap.getByLabel('An wen?').selectOption({ value: String(bodo.userId) });
  await expect(swap.getByText('Bodo ist gerade weg.')).toBeVisible();
  await swap.getByRole('button', { name: 'Angebot senden' }).click();
  await expect(swap.getByRole('alert')).toContainText('Bodo');
  await page.keyboard.press('Escape');

  // R4: Im Duell ist Bodo nicht wählbar.
  await page.goto('/duelle');
  await page.getByRole('button', { name: 'Herausfordern' }).click();
  const duel = page.getByRole('dialog', { name: 'Herausfordern' });
  await expect(duel.getByLabel('Gegen wen?').locator(`option[value="${bodo.userId}"]`)).toBeDisabled();
  await page.keyboard.press('Escape');

  // R2: Die automatische Zuteilung überspringt Bodo, obwohl er weniger hat als Alva.
  await page.goto('/wg-plan');
  await page.getByRole('button', { name: 'Neue Aufgabe' }).click();
  await page.getByLabel('Was ist zu tun?').fill('Küche wischen');
  await page.getByRole('button', { name: 'Aufgabe anlegen', exact: true }).click();
  await expect(toast(page, '„Küche wischen“ angelegt. Zuerst dran: Cleo.')).toBeVisible();

  // R1, AK-F1-3b: Nach dem Abhaken wäre Bodo dran; er ist am neuen Termin weg, also Cleo.
  await page.goto('/');
  await checkOff(page, 'Bad putzen').click();
  await expect(toast(page, 'Cleo')).toBeVisible();
  const after = await findTask(alva, 'Bad putzen');
  expect(after.assignee.id).toBe(cleo.userId);
  expect(after.dueDate).toBe(inDays(7));
  expect(after.id).toBe(bath.id);
});
