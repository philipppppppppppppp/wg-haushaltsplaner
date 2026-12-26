/* Abgelaufene Sitzung und veraltete Ansichten (AK-F1-3d, AK-M-1d). */
import {
  checkOff,
  createTask,
  expect,
  expireSessions,
  findTask,
  navLink,
  offerSwap,
  PASSWORD,
  taskCard,
  test,
  toast,
} from './support.js';

test('abgelaufene Sitzung: zurück zur Anmeldung mit Erklärung, danach weiter @handy', async ({
  newFlat,
}) => {
  const [alva] = await newFlat(['Alva']);
  const page = alva!.page;
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Meine Aufgaben' })).toBeVisible();

  expireSessions(alva!.userId);
  await navLink(page, 'WG-Plan').click();
  await expect(page.getByRole('status').filter({ hasText: 'abgelaufen' })).toHaveText(
    'Deine Anmeldung ist abgelaufen. Bitte melde dich an.',
  );
  await page.getByLabel('E-Mail').fill(alva!.email);
  await page.getByLabel('Passwort').fill(PASSWORD);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
});

test('zwei Fenster: veraltetes Abhaken dreht die Aufgabe nicht ein zweites Mal', async ({
  newFlat,
}) => {
  const [alva, bodo] = await newFlat(['Alva', 'Bodo']);
  await createTask(alva!, 'Herd putzen', alva!);
  const first = alva!.page;
  const second = await first.context().newPage();
  await first.goto('/');
  await second.goto('/');
  await expect(checkOff(second, 'Herd putzen')).toBeVisible();

  await checkOff(first, 'Herd putzen').click();
  await expect(toast(first, 'Erledigt!')).toBeVisible();
  const afterFirst = await findTask(alva!, 'Herd putzen');

  await checkOff(second, 'Herd putzen').click();
  await expect(toast(second, 'Die Ansicht wurde neu geladen.')).toBeVisible();
  await expect(checkOff(second, 'Herd putzen')).toBeHidden();
  expect(await findTask(alva!, 'Herd putzen')).toEqual(afterFirst);
  expect(afterFirst.assignee.id).toBe(bodo!.userId);
});

test('zwei Fenster: Bearbeiten einer inzwischen gelöschten Aufgabe wird erklärt', async ({
  newFlat,
}) => {
  const [alva] = await newFlat(['Alva']);
  await createTask(alva!, 'Balkon fegen', alva!);
  const first = alva!.page;
  const second = await first.context().newPage();
  await first.goto('/wg-plan');
  await second.goto('/wg-plan');
  await second.getByRole('button', { name: 'Balkon fegen bearbeiten' }).click();

  await first.getByRole('button', { name: 'Balkon fegen löschen' }).click();
  await first.getByRole('button', { name: 'Löschen', exact: true }).click();
  await expect(toast(first, 'Aufgabe gelöscht.')).toBeVisible();

  await second.getByLabel('Was ist zu tun?').fill('Balkon wischen');
  await second.getByRole('button', { name: 'Speichern' }).click();
  await expect(toast(second, 'Nicht gespeichert:')).toBeVisible();
  await expect(second.getByRole('dialog')).toBeHidden();
  await expect(taskCard(second, 'Balkon fegen')).toBeHidden();
});

test('veraltete Ansicht: ein zurückgezogenes Angebot lässt sich nicht mehr annehmen', async ({
  newFlat,
}) => {
  const [alva, bodo] = await newFlat(['Alva', 'Bodo']);
  const task = await createTask(alva!, 'Kühlschrank auswischen', alva!);
  await offerSwap(alva!, bodo!, task);
  await bodo!.page.goto('/tausch');
  const accept = bodo!.page.getByRole('button', { name: /Kühlschrank auswischen annehmen/ });
  await expect(accept).toBeVisible();

  await alva!.page.goto('/tausch');
  await alva!.page.getByRole('button', { name: /Kühlschrank auswischen zurückziehen/ }).click();
  await expect(toast(alva!.page, 'Angebot zurückgezogen.')).toBeVisible();

  await accept.click();
  await expect(toast(bodo!.page, 'Die Ansicht wurde neu geladen.')).toBeVisible();
  await expect(accept).toBeHidden();
  expect((await findTask(bodo!, 'Kühlschrank auswischen')).assignee.id).toBe(alva!.userId);
});
