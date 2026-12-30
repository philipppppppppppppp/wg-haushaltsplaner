/*
 * #94: Was beim Start gleichzeitig läuft und wie sich nachgeladene Dialoge bei langsamem und
 * ausgefallenem Netz verhalten. Statt fester Zeiten hält der Test Antworten an.
 */
import type { Page } from '@playwright/test';
import {
  addItem,
  createExpense,
  createTask,
  expect,
  expectNoSevereAxe,
  navLink,
  PASSWORD,
  settlement,
  shoppingItems,
  test,
  type Person,
} from './support.js';

async function hold(page: Page, url: string | RegExp): Promise<() => void> {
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

/* Der letzte Stand ist zu sehen, aber erst nach der Antwort bedienbar. */
test('Tipp auf den gemerkten Stand verfällt, der Fokus stimmt', async ({ newFlat }) => {
  const [alva] = (await newFlat(['Alva'])) as [Person];
  await createTask(alva, 'Küche wischen', alva);
  const page = alva.page;
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
  const edit = page.getByRole('button', { name: 'Küche wischen bearbeiten' });
  await page.goto('/wg-plan');
  await expect(edit).toBeVisible();
  await nav.getByRole('link', { name: 'Mehr' }).click();
  const release = await hold(page, '**/api/tasks');
  await nav.getByRole('link', { name: 'WG-Plan' }).click();
  await expect(page.locator('.wg-stale-hint')).toHaveText('Lädt …');
  await expect(page.getByRole('main')).toBeFocused();
  // Ein echter Mausklick an die Stelle des Knopfs, ohne auf Bedienbarkeit zu warten.
  const box = (await edit.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  release();
  await expect(page.locator('.wg-page')).not.toHaveAttribute('inert');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await edit.click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('Ansicht per Tastatur gewechselt: Der Fokus bleibt auf dem Knopf', async ({ newFlat }) => {
  const [alva] = (await newFlat(['Alva'])) as [Person];
  const page = alva.page;
  const view = (name: string) =>
    page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name });
  await page.goto('/kosten');
  await page.waitForLoadState('networkidle');
  await view('Übersicht').click();
  // Der Klick allein reicht nicht: Kommt der Tastendruck vor dem Wechsel, ist „Ausgaben“ noch nicht weg,
  // dann wird nichts neu geladen und nichts gesperrt. Deshalb auf den Wechsel warten.
  await expect(view('Übersicht')).toHaveAttribute('aria-pressed', 'true');
  const release = await hold(page, /\/api\/expenses(\?|$)/);
  await view('Ausgaben').press('Enter');
  await expect(page.locator('.wg-page')).toHaveAttribute('inert');
  release();
  await expect(page.locator('.wg-page')).not.toHaveAttribute('inert');
  await expect(view('Ausgaben')).toBeFocused();
});

/* Die Fälle, in denen nachgeholte Klicks Daten verloren oder Knöpfe lahmgelegt haben. */

/** Seite besuchen, weggehen und mit angehaltener Antwort zurückkommen. */
async function returnStale(page: Page, area: string, url: RegExp): Promise<() => void> {
  await page.waitForLoadState('networkidle');
  await navLink(page, 'Mehr').click();
  const release = await hold(page, url);
  await navLink(page, area).click();
  await expect(page.locator('.wg-page')).toHaveAttribute('inert');
  return release;
}

/** Mausklick an die Stelle eines Knopfs, ohne auf Bedienbarkeit zu warten. */
async function tap(page: Page, name: string | RegExp): Promise<void> {
  const box = (await page.getByRole('button', { name, includeHidden: true }).boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

const writes = (page: Page) => {
  const list: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET') list.push(new URL(request.url()).pathname);
  });
  return list;
};

async function twoWithExpense(newFlat: (names: string[]) => Promise<Person[]>) {
  const [alva, bodo] = (await newFlat(['Alva', 'Bodo'])) as [Person, Person];
  await createExpense(alva, [alva, bodo], { title: 'Strom', amountCents: 1000 });
  return bodo;
}

test('Kein Klick wird nachgeholt, „Neue Ausgabe“ bleibt neu', async ({ newFlat }) => {
  const bodo = await twoWithExpense(newFlat);
  const page = bodo.page;
  await page.goto('/kosten');
  const release = await returnStale(page, 'Kosten', /\/api\/expenses(\?|$)/);
  await tap(page, /Strom/);
  await tap(page, 'Neue Ausgabe');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.wg-stale-hint')).toHaveText('Lädt …');
  await expectNoSevereAxe(page, 'Kosten mit altem Stand');
  release();
  await expect(page.locator('.wg-page')).not.toHaveAttribute('inert');
  await expect(page.locator('.wg-stale-hint')).toBeEmpty();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Neue Ausgabe' }).click();
  await expect(page.getByRole('dialog', { name: 'Neue Ausgabe' })).toBeVisible();
});

test('Scheitert nur die Monatssumme, bleibt alles bedienbar', async ({ newFlat }) => {
  const bodo = await twoWithExpense(newFlat);
  const page = bodo.page;
  await page.goto('/kosten');
  await page.waitForLoadState('networkidle');
  await navLink(page, 'Mehr').click();
  await page.route('**/api/expense-stats', (route) => route.abort());
  await navLink(page, 'Kosten').click();
  await page.getByRole('button', { name: /Strom/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Ausgleich' }).click();
  await page.getByRole('button', { name: /^Bezahlt/ }).click();
  await expect.poll(async () => (await settlement(bodo)).payments.length).toBe(1);
});

test('Nach gescheitertem Laden wird „Bezahlt“ nie nachträglich gebucht', async ({ newFlat }) => {
  const bodo = await twoWithExpense(newFlat);
  const page = bodo.page;
  await page.clock.install();
  await page.goto('/kosten?ansicht=ausgleich');
  await page.waitForLoadState('networkidle');
  await navLink(page, 'Mehr').click();
  let fail = () => {};
  const gate = new Promise<void>((resolve) => (fail = resolve));
  await page.route('**/api/settlement', async (route) => {
    await gate;
    await route.abort();
  });
  const sent = writes(page);
  await navLink(page, 'Kosten').click();
  await page.getByRole('button', { name: 'Ausgleich' }).click();
  await expect(page.locator('.wg-page')).toHaveAttribute('inert');
  await tap(page, /^Bezahlt/);
  fail();
  await expect(page.getByRole('alert')).toContainText('Keine Verbindung');
  await expect(page.getByRole('button', { name: /^Bezahlt/ })).toHaveCount(0);
  await page.unroute('**/api/settlement');
  // Zurück im Fenster, später: Das stille Nachladen gelingt und bucht trotzdem nichts.
  await page.clock.fastForward(20_000);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByRole('button', { name: /^Bezahlt/ })).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(sent).toEqual([]);
  expect((await settlement(bodo)).payments).toEqual([]);
});

test('Zwei Tipps auf den alten Stand: keiner geht halb verloren', async ({ newFlat }) => {
  const [alva] = (await newFlat(['Alva'])) as [Person];
  await addItem(alva, 'Milch');
  await addItem(alva, 'Brot');
  const page = alva.page;
  await page.goto('/einkauf');
  const release = await returnStale(page, 'Einkauf', /\/api\/shopping$/);
  const sent = writes(page);
  await tap(page, 'Milch in den Korb');
  await tap(page, 'Brot in den Korb');
  release();
  await expect(page.locator('.wg-page')).not.toHaveAttribute('inert');
  expect(sent).toEqual([]);
  await page.getByRole('button', { name: 'Milch in den Korb' }).click();
  await page.getByRole('button', { name: 'Brot in den Korb' }).click();
  await expect
    .poll(async () => (await shoppingItems(alva)).filter((item) => item.inCart).length)
    .toBe(2);
});
