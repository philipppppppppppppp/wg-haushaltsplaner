/*
 * #94: Was beim Start gleichzeitig läuft und wie sich nachgeladene Dialoge bei langsamem und
 * ausgefallenem Netz verhalten. Statt fester Zeiten hält der Test Antworten an.
 */
import type { Page } from '@playwright/test';
import { createTask, expect, PASSWORD, test, type Person } from './support.js';

async function hold(page: Page, url: string): Promise<() => void> {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(url, async (route) => {
    await gate;
    await route.continue();
  });
  return release;
}

test('Seite, Daten, Schrift und Foto warten nicht auf die Anmeldeprüfung', async ({ newFlat }) => {
  const [alva] = (await newFlat(['Alva'])) as [Person];
  const page = alva.page;
  // Einmal angemeldet: Danach weiß das Gerät, was es beim Start vorab holen kann.
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
  await page.waitForLoadState('networkidle');

  const release = await hold(page, '**/api/auth/me');
  const asked: string[] = [];
  page.on('request', (request) => asked.push(new URL(request.url()).pathname));
  await page.reload({ waitUntil: 'commit' });
  for (const part of [
    '/api/auth/me',
    '/api/wg',
    '/api/overview',
    'MeinPlanPage-',
    'hanken-grotesk-latin-wght',
    'kueche-breit-',
  ]) {
    await expect.poll(() => asked.filter((path) => path.includes(part)).length, part).toBe(1);
  }
  // Ohne Antwort steht nur die Ladeanzeige, noch nichts aus den Vorabantworten.
  await expect(page.getByText('WG-Planer startet …')).toBeVisible();
  release();
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  for (const part of ['/api/overview', 'hanken-grotesk-latin-wght', 'kueche-']) {
    expect(asked.filter((path) => path.includes(part)), part).toHaveLength(1);
  }
});

test('ohne Anmeldung lädt nur das Foto der Anmeldeseite', async ({ newPage }) => {
  const page = await newPage();
  const photos: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.includes('kueche-')) photos.push(path);
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Willkommen zurück' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.goto('/anmelden');
  await page.waitForLoadState('networkidle');
  expect(new Set(photos).size).toBe(1);
  expect(photos[0]).toContain('kueche-hoch-');
});

test('Dialog, dessen Code noch lädt: Cursor und Rückweg wie gewohnt', async ({ newFlat }) => {
  const [alva] = (await newFlat(['Alva', 'Bodo'])) as [Person];
  await createTask(alva, 'Küche wischen', alva);
  const page = alva.page;
  const release = await hold(page, '**/assets/DuelDialogs-*.js');
  await page.goto('/duelle');
  const opener = page.getByRole('button', { name: 'Herausfordern', exact: true });
  await opener.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Herausfordern' });
  await expect(dialog.getByRole('button', { name: 'Schließen' })).toBeFocused();
  release();
  await expect(dialog.getByLabel('Gegen wen?')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
});

test('Lädt der Dialog nicht, hilft „Erneut versuchen“', async ({ newFlat }) => {
  const [alva] = (await newFlat(['Alva', 'Bodo'])) as [Person];
  await createTask(alva, 'Küche wischen', alva);
  const page = alva.page;
  let broken = true;
  await page.route('**/assets/DuelDialogs-*', (route) =>
    broken ? route.abort() : route.continue(),
  );
  await page.goto('/duelle');
  await page.getByRole('button', { name: 'Herausfordern', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Herausfordern' });
  await expect(dialog.getByRole('alert')).toContainText('Keine Verbindung zum Server');
  broken = false;
  await dialog.getByRole('button', { name: 'Erneut versuchen' }).click();
  await expect(dialog.getByLabel('Gegen wen?')).toBeVisible();
  // Auch die Gestaltung ist nachgekommen.
  await expect
    .poll(() => page.evaluate(() => [...document.styleSheets].some((s) => s.href?.includes('DuelDialogs'))))
    .toBe(true);
});

test('Lädt das Programm nicht, hilft „Neu laden“', async ({ newPage }) => {
  const page = await newPage();
  let broken = true;
  await page.route('**/assets/index-*.js', (route) => (broken ? route.abort() : route.continue()));
  await page.goto('/anmelden');
  await expect(page.getByRole('alert')).toContainText('WG-Planer konnte nicht laden.');
  broken = false;
  await page.getByRole('link', { name: 'Neu laden' }).click();
  await expect(page.getByRole('heading', { name: 'Willkommen zurück' })).toBeVisible();
});

test('Meldet sich im zweiten Tab jemand anderes an, folgt der erste', async ({ newFlat }) => {
  const [alva] = (await newFlat(['Alva'])) as [Person];
  const [bodo] = (await newFlat(['Bodo'])) as [Person];
  await createTask(alva, 'Alvas Aufgabe', alva);
  const page = alva.page;
  await page.goto('/wg-plan');
  await expect(page.getByText('Alvas Aufgabe').first()).toBeVisible();
  const other = await page.context().newPage();
  await other.goto('/mehr');
  await other.getByRole('button', { name: 'Abmelden', exact: true }).click();
  await other.getByLabel('E-Mail').fill(bodo.email);
  await other.getByLabel('Passwort', { exact: true }).fill(PASSWORD);
  await other.getByRole('button', { name: 'Anmelden', exact: true }).last().click();
  await expect(other.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Neue Aufgabe' })).toBeVisible();
  await expect(page.getByText('Alvas Aufgabe')).toHaveCount(0);
});
