/* Zwei neue Personen (US-A-1, US-A-4) und falsches Passwort (US-A-2), alles über die Oberfläche. */
import type { Page } from '@playwright/test';
import { checkOff, expect, navLink, newEmail, PASSWORD, taskCard, test, toast } from './support.js';

async function signUp(page: Page, name: string, email: string) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Neu hier? Konto anlegen' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('E-Mail').fill(email);
  await page.getByLabel('Passwort').fill(PASSWORD);
  await page.getByRole('button', { name: 'Konto anlegen' }).click();
  await expect(page.getByRole('heading', { name: `Hallo ${name}! Wo wohnst du?` })).toBeVisible();
}

test('zwei neue Personen: gründen, mit Code beitreten, beide sehen denselben Plan @handy', async ({
  newPage,
}) => {
  const alva = await newPage();
  const bodo = await newPage();

  await signUp(alva, 'Alva', newEmail());
  await alva.getByLabel('Name der WG').fill('WG Ahornweg');
  await alva.getByRole('button', { name: 'WG gründen' }).click();
  await expect(alva.getByRole('heading', { name: 'WG Ahornweg ist bereit' })).toBeVisible();
  const code = await alva.locator('.wg-invite__code').innerText();
  await alva.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(alva.getByRole('heading', { name: 'Hol deine WG dazu' })).toBeVisible();

  await signUp(bodo, 'Bodo', newEmail());
  await bodo.getByLabel('Einladungscode').fill('FALSCH-222222');
  await bodo.getByRole('button', { name: 'Beitreten' }).click();
  await expect(bodo.getByLabel('Einladungscode')).toHaveAttribute('aria-invalid', 'true');
  // Klein geschrieben und mit Leerzeichen: so kommt ein Code oft aus dem Chat.
  await bodo.getByLabel('Einladungscode').fill(` ${code.toLowerCase()} `);
  await bodo.getByRole('button', { name: 'Beitreten' }).click();
  await expect(toast(bodo, 'Willkommen in der WG Ahornweg!')).toBeVisible();

  // Die offene App lädt die Mitglieder nur beim Start: ohne Neuladen fehlt Bodo in „Wer fängt an?“
  // (Mangel an FE, docs/qa/integrationstests/m1.md).
  await alva.reload();
  await navLink(alva, 'WG-Plan').click();
  await alva.getByRole('button', { name: 'Neue Aufgabe' }).click();
  await alva.getByLabel('Was ist zu tun?').fill('Flur saugen');
  await alva.getByLabel('Wer fängt an?').selectOption({ label: 'Bodo' });
  await alva.getByRole('button', { name: 'Aufgabe anlegen', exact: true }).click();
  await expect(toast(alva, '„Flur saugen“ angelegt. Zuerst dran: Bodo.')).toBeVisible();

  await navLink(bodo, 'WG-Plan').click();
  await expect(taskCard(bodo, 'Flur saugen')).toContainText('Du');
  await expect(taskCard(alva, 'Flur saugen')).toContainText('Bodo');
  await navLink(bodo, 'Mein Plan').click();
  await expect(checkOff(bodo, 'Flur saugen')).toBeVisible();
});

test('falsches Passwort: Meldung, Eingabe bleibt, danach klappt die Anmeldung @handy', async ({
  newFlat,
}) => {
  const [{ page, email }] = await newFlat(['Alva']);
  await page.goto('/mehr');
  await page.getByRole('button', { name: 'Abmelden' }).click();

  await page.getByLabel('E-Mail').fill(email);
  await page.getByLabel('Passwort').fill('ganz-falsch-123');
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('E-Mail oder Passwort stimmt nicht.');
  await expect(page.getByLabel('E-Mail')).toHaveValue(email);

  await page.getByLabel('Passwort').fill(PASSWORD);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Meine Aufgaben' })).toBeVisible();
});
