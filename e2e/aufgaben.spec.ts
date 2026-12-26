/* Anlegen, abhaken, rückgängig, pausieren, löschen, wiederherstellen (US-F1-1, 3, 5). */
import {
  checkOff,
  createTask,
  expect,
  findTask,
  navLink,
  taskCard,
  test,
  toast,
} from './support.js';

test('Aufgabe anlegen, abhaken und rückgängig: Zuständigkeit stimmt bei beiden @handy', async ({
  newFlat,
}) => {
  const [alva, bodo] = await newFlat(['Alva', 'Bodo']);
  await alva!.page.goto('/wg-plan');
  await alva!.page.getByRole('button', { name: 'Neue Aufgabe' }).click();
  await alva!.page.getByLabel('Was ist zu tun?').fill('Bad putzen');
  await alva!.page.getByLabel('Wer fängt an?').selectOption({ label: 'Ich' });
  await alva!.page.getByRole('button', { name: 'Aufgabe anlegen', exact: true }).click();
  await expect(taskCard(alva!.page, 'Bad putzen')).toContainText('Du');
  const before = await findTask(alva!, 'Bad putzen');

  await navLink(alva!.page, 'Mein Plan').click();
  await checkOff(alva!.page, 'Bad putzen').click();
  await expect(toast(alva!.page, 'Erledigt! Nächste Runde: Bodo am')).toBeVisible();
  await expect(checkOff(alva!.page, 'Bad putzen')).toBeHidden();
  await bodo!.page.goto('/');
  await expect(checkOff(bodo!.page, 'Bad putzen')).toBeVisible();
  const done = await findTask(bodo!, 'Bad putzen');
  expect(done.assignee.id).toBe(bodo!.userId);
  expect(done.dueDate > before.dueDate).toBe(true);

  await alva!.page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(checkOff(alva!.page, 'Bad putzen')).toBeVisible();
  await bodo!.page.reload();
  await expect(bodo!.page.getByRole('heading', { name: 'Alles erledigt' })).toBeVisible();
  const undone = await findTask(bodo!, 'Bad putzen');
  expect(undone.assignee.id).toBe(alva!.userId);
  expect(undone.dueDate).toBe(before.dueDate);
});

test('pausieren, löschen und wiederherstellen; beide sehen den Stand @handy', async ({
  newFlat,
}) => {
  const [alva, bodo] = await newFlat(['Alva', 'Bodo']);
  await createTask(alva!, 'Altglas wegbringen', alva!);
  const a = alva!.page;
  const b = bodo!.page;
  await a.goto('/wg-plan');
  await b.goto('/wg-plan');
  // Löschen dürfen nur Admins.
  await expect(b.getByRole('button', { name: 'Altglas wegbringen löschen' })).toBeDisabled();

  await a.getByRole('button', { name: 'Altglas wegbringen pausieren' }).click();
  await expect(toast(a, '„Altglas wegbringen“ pausiert.')).toBeVisible();
  await b.reload();
  await expect(taskCard(b, 'Altglas wegbringen')).toContainText('pausiert');
  await a.getByRole('button', { name: 'Altglas wegbringen fortsetzen' }).click();
  await expect(toast(a, '„Altglas wegbringen“ läuft wieder.')).toBeVisible();

  await a.getByRole('button', { name: 'Altglas wegbringen löschen' }).click();
  await a.getByRole('button', { name: 'Löschen', exact: true }).click();
  await expect(toast(a, 'Aufgabe gelöscht.')).toBeVisible();
  await expect(taskCard(a, 'Altglas wegbringen')).toBeHidden();
  await b.reload();
  await expect(b.getByRole('heading', { name: 'Noch keine Aufgaben' })).toBeVisible();

  await a.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(taskCard(a, 'Altglas wegbringen')).toContainText('Du');
  await b.reload();
  await expect(taskCard(b, 'Altglas wegbringen')).toContainText('Alva');
});
