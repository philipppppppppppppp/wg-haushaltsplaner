/*
 * Ein durchgehender Ablauf mit drei Personen über F1 bis F7 und Anmeldung, alles über die
 * Oberfläche: registrieren, gründen, beitreten, Aufgabe, abhaken, Tausch, Duell, Ausgabe,
 * Ausgleich, Einkauf abrechnen, Abwesenheit, Austritt.
 */
import type { Page } from '@playwright/test';
import {
  balances,
  checkOff,
  expect,
  findTask,
  navLink,
  newEmail,
  openSwaps,
  PASSWORD,
  taskCard,
  test,
  toast,
  type Person,
} from './support.js';

async function signUp(page: Page, name: string): Promise<Person> {
  const email = newEmail();
  await page.goto('/');
  await page.getByRole('link', { name: 'Neu hier? Konto anlegen' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('E-Mail').fill(email);
  await page.getByLabel('Passwort').fill(PASSWORD);
  await page.getByRole('button', { name: 'Konto anlegen' }).click();
  await expect(page.getByRole('heading', { name: `Hallo ${name}! Wo wohnst du?` })).toBeVisible();
  const me = await page.request.get('/api/auth/me');
  const { user } = (await me.json()) as { user: { id: number } };
  return { name, email, userId: user.id, page };
}

async function createTaskByUi(page: Page, title: string, who: string) {
  await navLink(page, 'WG-Plan').click();
  await page.getByRole('button', { name: 'Neue Aufgabe' }).click();
  await page.getByLabel('Was ist zu tun?').fill(title);
  await page.getByLabel('Wer fängt an?').selectOption({ label: who });
  await page.getByRole('button', { name: 'Aufgabe anlegen', exact: true }).click();
  await expect(toast(page, `„${title}“ angelegt.`)).toBeVisible();
}

async function pickByText(page: Page, label: string, text: string) {
  const select = page.getByRole('dialog').getByLabel(label);
  const value = await select.locator('option', { hasText: text }).getAttribute('value');
  await select.selectOption(value!);
}

async function openDuels(page: Page) {
  if (page.viewportSize()!.width < 760) {
    await navLink(page, 'Mehr').click();
    await page.getByRole('link', { name: /Zu den Duellen/ }).click();
  } else {
    await navLink(page, 'Duelle').click();
  }
}

async function pickMoves(page: Page, moves: readonly string[]) {
  for (const [index, move] of moves.entries()) {
    const group = page.getByRole('dialog').getByRole('group', { name: `Runde ${index + 1}` });
    await group.getByRole('radio', { name: move }).check();
  }
}

test('drei Personen durch F1 bis F7, am Ende sind die Salden in Summe 0 @handy', async ({
  newPage,
}) => {
  test.setTimeout(120_000);
  const [alvaPage, bodoPage, cleoPage] = [await newPage(), await newPage(), await newPage()];

  // Anmeldung: registrieren, gründen, mit Code beitreten.
  const alva = await signUp(alvaPage, 'Alva');
  await alvaPage.getByLabel('Name der WG').fill('WG Gesamtprobe');
  await alvaPage.getByRole('button', { name: 'WG gründen' }).click();
  const code = await alvaPage.locator('.wg-invite__code').innerText();
  await alvaPage.getByRole('button', { name: 'Los geht’s' }).click();
  const others: Person[] = [];
  for (const [page, name] of [
    [bodoPage, 'Bodo'],
    [cleoPage, 'Cleo'],
  ] as const) {
    others.push(await signUp(page, name));
    await page.getByLabel('Einladungscode').fill(code);
    await page.getByRole('button', { name: 'Beitreten' }).click();
    await expect(toast(page, 'Willkommen in der WG Gesamtprobe!')).toBeVisible();
  }
  const [bodo, cleo] = others as [Person, Person];

  // F1: Aufgaben anlegen und abhaken.
  await createTaskByUi(alvaPage, 'Bad putzen', 'Bodo');
  await createTaskByUi(alvaPage, 'Küche wischen', 'Ich');
  await createTaskByUi(alvaPage, 'Müll rausbringen', 'Cleo');
  // AK-F1-3f, Q-IA-3: Vom Start der App reicht ein Tipp (höchstens 3).
  await bodoPage.goto('/');
  await checkOff(bodoPage, 'Bad putzen').click();
  await expect(toast(bodoPage, 'Cleo')).toBeVisible();

  // F2: Alva gibt die Küche an Bodo, Bodo nimmt an.
  await alvaPage.goto('/');
  await openSwaps(alvaPage);
  await alvaPage.getByRole('button', { name: 'Tausch anbieten' }).click();
  await pickByText(alvaPage, 'Deine Aufgabe', 'Küche wischen');
  await pickByText(alvaPage, 'An wen?', 'Bodo');
  await alvaPage.getByRole('button', { name: 'Angebot senden' }).click();
  await expect(toast(alvaPage, 'Angebot an Bodo geschickt.')).toBeVisible();
  await bodoPage.goto('/');
  await bodoPage.getByRole('button', { name: 'Angebot von Alva zu Küche wischen annehmen' }).click();
  await expect(toast(bodoPage, 'Du übernimmst „Küche wischen“.')).toBeVisible();

  // F3: Cleo setzt „Müll“ ein, Bodo gewinnt mit seiner Küche: Die Küche geht an Cleo (R6).
  await cleoPage.goto('/');
  await openDuels(cleoPage);
  await cleoPage.getByRole('button', { name: 'Herausfordern' }).click();
  const challenge = cleoPage.getByRole('dialog', { name: 'Herausfordern' });
  await challenge.getByRole('radio', { name: 'Schere, Stein, Papier' }).check();
  await pickByText(cleoPage, 'Gegen wen?', 'Bodo');
  await pickByText(cleoPage, 'Dein Einsatz', 'Müll rausbringen');
  await pickMoves(cleoPage, ['Schere', 'Schere', 'Schere']);
  await challenge.getByRole('button', { name: 'Herausfordern' }).click();
  await expect(toast(cleoPage, 'Bodo ist herausgefordert.')).toBeVisible();
  await bodoPage.goto('/');
  await openDuels(bodoPage);
  await bodoPage.getByRole('button', { name: /^Spielen gegen Cleo / }).click();
  await pickByText(bodoPage, 'Dein Einsatz', 'Küche wischen');
  await pickMoves(bodoPage, ['Stein', 'Stein', 'Stein']);
  await bodoPage.getByRole('dialog').getByRole('button', { name: 'Spielen' }).click();
  await expect(bodoPage.getByRole('dialog', { name: 'Duell-Ergebnis' })).toBeVisible();
  await alvaPage.goto('/wg-plan');
  await expect(taskCard(alvaPage, 'Küche wischen').locator('.wg-person b')).toHaveText('Cleo');

  // F4: Alva erfasst eine Ausgabe für alle.
  await navLink(alvaPage, 'Kosten').click();
  await alvaPage.getByRole('button', { name: 'Neue Ausgabe', exact: true }).click();
  const expense = alvaPage.getByRole('dialog', { name: 'Neue Ausgabe' });
  await expense.getByLabel('Betrag in €').fill('30,00');
  await expense.getByLabel('Wofür?').fill('Grillabend');
  await expense.getByRole('button', { name: 'Ausgabe speichern' }).click();
  await expect(toast(alvaPage, '30,00 € für „Grillabend“ erfasst.')).toBeVisible();

  // F6: Cleo setzt Milch auf die Liste, Bodo legt sie in den Korb und rechnet ab.
  await cleoPage.goto('/einkauf');
  await cleoPage.getByRole('textbox', { name: 'Artikel' }).fill('Milch');
  await cleoPage.getByRole('textbox', { name: 'Artikel' }).press('Enter');
  await expect(cleoPage.getByRole('button', { name: 'Milch in den Korb' })).toBeVisible();
  await bodoPage.goto('/einkauf');
  await bodoPage.getByRole('button', { name: 'Milch in den Korb' }).click();
  await bodoPage.getByRole('button', { name: 'Einkauf abrechnen' }).click();
  await bodoPage.getByLabel('Was hast du bezahlt? (in €)').fill('3,00');
  await bodoPage.getByRole('dialog').getByRole('button', { name: 'Abrechnen' }).click();
  await expect(toast(bodoPage, 'Einkauf über 3,00 €')).toBeVisible();
  expect(await balances(alva)).toEqual([1900, -800, -1100]);

  // F5: Bodo und Cleo zahlen, was vorgeschlagen ist.
  for (const person of [bodo, cleo]) {
    await person.page.goto('/kosten?ansicht=ausgleich');
    await person.page.getByRole('button', { name: /^Bezahlt: Du an Alva/ }).click();
    await expect(toast(person.page, `${person.name} an Alva`)).toBeVisible();
  }
  await expect(cleoPage.getByRole('heading', { name: 'Alles ausgeglichen' })).toBeVisible();

  // F7: Cleo ist heute weg, ihre heute fälligen Aufgaben gehen weiter.
  await cleoPage.goto('/anwesenheit');
  await cleoPage.getByRole('button', { name: 'Abwesenheit eintragen' }).click();
  await cleoPage.getByRole('dialog').getByRole('button', { name: 'Eintragen' }).click();
  // R3: Ihre heute fälligen Aufgaben (Küche, Müll) gehen an die beiden anderen, je eine.
  await expect(toast(cleoPage, 'Eingetragen. 2 Aufgaben wurden neu verteilt.')).toBeVisible();
  const moved = await Promise.all(['Küche wischen', 'Müll rausbringen'].map((t) => findTask(alva, t)));
  expect(moved.map((task) => task.assignee.id).sort()).toEqual([alva.userId, bodo.userId].sort());
  // Das Bad ist erst in einer Woche fällig und bleibt bei Cleo.
  expect((await findTask(alva, 'Bad putzen')).assignee.id).toBe(cleo.userId);
  await alvaPage.goto('/');
  await expect(alvaPage.getByRole('main').getByText('gerade weg')).toBeVisible();

  // Austritt: Cleo geht, die Salden bleiben in Summe 0.
  await cleoPage.goto('/mehr');
  await cleoPage.getByRole('button', { name: 'WG verlassen' }).click();
  await cleoPage.getByRole('dialog').getByRole('button', { name: 'WG verlassen' }).click();
  await expect(cleoPage.getByRole('heading', { name: /Wo wohnst du\?/ })).toBeVisible();
  const rest = await balances(alva);
  expect(rest.reduce((sum, cents) => sum + cents, 0)).toBe(0);
  expect(rest.every((cents) => cents === 0)).toBe(true);
});
