/* Tausch ohne und mit Gegenaufgabe (US-F2-1, US-F2-2): erst die Annahme ändert den Plan. */
import type { Page } from '@playwright/test';
import {
  type Person,
  checkOff,
  createTask,
  expect,
  findTask,
  navLink,
  openSwaps,
  taskCard,
  test,
  toast,
} from './support.js';

async function offer(page: Page, task: string, to: string, counter?: string) {
  await openSwaps(page);
  await page.getByRole('button', { name: 'Tausch anbieten' }).click();
  const dialog = page.getByRole('dialog', { name: 'Tausch anbieten' });
  const pick = async (label: string, title: string) => {
    const select = dialog.getByLabel(label);
    const value = await select.locator('option', { hasText: title }).getAttribute('value');
    await select.selectOption(value!);
  };
  await pick('Deine Aufgabe', task);
  await dialog.getByLabel('An wen?').selectOption({ label: to });
  if (counter) await pick('Im Gegenzug', counter);
  await dialog.getByRole('button', { name: 'Angebot senden' }).click();
  await expect(toast(page, `Angebot an ${to} geschickt.`)).toBeVisible();
}

/** Beide Ansichten und der Server nennen dieselbe zuständige Person. */
async function expectAssignee(people: Person[], title: string, assignee: Person) {
  for (const person of people) {
    await person.page.goto('/wg-plan');
    const shown = person === assignee ? 'Du' : assignee.name;
    await expect(taskCard(person.page, title).locator('.wg-person b')).toHaveText(shown);
    expect((await findTask(person, title)).assignee.id).toBe(assignee.userId);
  }
}

test('Tausch ohne Gegenaufgabe: nach der Annahme ist die andere Person zuständig @handy', async ({
  newFlat,
}) => {
  const [alva, bodo] = await newFlat(['Alva', 'Bodo']);
  await createTask(alva!, 'Küche wischen', alva!);
  await alva!.page.goto('/');
  await offer(alva!.page, 'Küche wischen', 'Bodo');
  await expectAssignee([alva!, bodo!], 'Küche wischen', alva!);

  await navLink(bodo!.page, 'Mein Plan').click();
  await bodo!.page
    .getByRole('button', { name: 'Angebot von Alva zu Küche wischen annehmen' })
    .click();
  await expect(toast(bodo!.page, 'Du übernimmst „Küche wischen“.')).toBeVisible();
  await expectAssignee([alva!, bodo!], 'Küche wischen', bodo!);
});

test('Tausch mit Gegenaufgabe: nach der Annahme sind beide Aufgaben getauscht @handy', async ({
  newFlat,
}) => {
  const [alva, bodo] = await newFlat(['Alva', 'Bodo']);
  await createTask(alva!, 'Müll rausbringen', alva!);
  await createTask(alva!, 'Fenster putzen', bodo!);
  await alva!.page.goto('/');
  await offer(alva!.page, 'Müll rausbringen', 'Bodo', 'Fenster putzen');
  await expectAssignee([alva!, bodo!], 'Fenster putzen', bodo!);

  await openSwaps(bodo!.page);
  await bodo!.page
    .getByRole('button', { name: 'Angebot von Alva zu Müll rausbringen annehmen' })
    .click();
  await expect(toast(bodo!.page, 'Getauscht:')).toBeVisible();
  await expectAssignee([alva!, bodo!], 'Müll rausbringen', bodo!);
  await expectAssignee([alva!, bodo!], 'Fenster putzen', alva!);
});

test('offener Tausch-Dialog: die Gegenaufgabe ändert sich, nichts geht still ohne Gegenleistung raus (#51)', async ({
  newFlat,
}) => {
  const [alva, bodo] = (await newFlat(['Alva', 'Bodo'])) as [Person, Person];
  await createTask(alva, 'Flur saugen', alva);
  await createTask(bodo, 'Bad wischen', bodo);
  const page = alva.page;
  await page.goto('/tausch');
  await page.getByRole('button', { name: 'Tausch anbieten' }).click();
  const counter = page.getByLabel('Im Gegenzug');
  await counter.selectOption({ label: 'Bad wischen · heute' });

  // Bodo hakt seine Aufgabe in seinem Fenster ab, sie wandert zu Alva.
  await bodo.page.goto('/');
  await checkOff(bodo.page, 'Bad wischen').click();
  await expect(toast(bodo.page, /Erledigt/)).toBeVisible();

  // Rückkehr zum Fenster, so wie der Browser sie meldet (nach der Drosselzeit).
  await page.waitForTimeout(5_100);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));

  await expect(counter.locator('option:checked')).toHaveText('Bad wischen (nicht mehr verfügbar)');
  await page.getByRole('button', { name: 'Angebot senden' }).click();
  await expect(counter).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('dialog', { name: 'Tausch anbieten' })).toBeVisible();
  const offers = await page.request.get('/api/swaps');
  expect(((await offers.json()) as { outgoing: unknown[] }).outgoing).toEqual([]);
});
