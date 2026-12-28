/*
 * Konto und WG (US-A-3, US-A-5 bis US-A-7) gegen den echten Server: Name, Passwort mit zweitem
 * Gerät, Code, Admin, Entfernen mit Rückgängig und die drei Fälle beim Verlassen.
 */
import type { Page } from '@playwright/test';
import {
  call,
  createTask,
  expect,
  findTask,
  navLink,
  PASSWORD,
  test,
  toast,
  type Person,
} from './support.js';

const headers = { 'X-WG-Client': 'web' };
const NEW_PASSWORD = 'e2e-Zweites-Kennwort-77';

async function openMore(person: Person) {
  await person.page.goto('/mehr');
  await expect(person.page.getByRole('heading', { level: 1, name: 'Mehr' })).toBeVisible();
}

const login = (page: Page, email: string, password: string) =>
  page.request.post('/api/auth/login', { headers, data: { email, password } });

const memberRow = (page: Page, name: string) =>
  page.locator('.wg-member-row').filter({ hasText: name });

const dialog = (page: Page) => page.getByRole('dialog');

const welcome = (page: Page) => page.getByRole('heading', { name: 'Willkommen zurück' });

const onboarding = (page: Page) => page.getByRole('heading', { name: /Wo wohnst du\?/ });

const join = (page: Page, code: string) =>
  page.request.post('/api/wg/join', { headers, data: { code } });

async function leave(person: Person, expected: string | RegExp) {
  await openMore(person);
  await person.page.getByRole('button', { name: 'WG verlassen' }).click();
  await expect(dialog(person.page)).toContainText(expected);
  await expect(dialog(person.page)).toContainText('nicht rückgängig');
  await dialog(person.page).getByRole('button', { name: 'WG verlassen' }).click();
  await expect(onboarding(person.page)).toBeVisible();
}

const role = async (person: Person) =>
  (await call<{ wg: { role: string } }>(person.page, 'get', '/api/auth/me')).wg.role;

test('Name und Passwort ändern, das zweite Gerät wird abgemeldet @handy', async ({
  newFlat,
  newPage,
}) => {
  const [alva, bodo] = (await newFlat(['Alva', 'Bodo'])) as [Person, Person];
  const second = await newPage();
  expect((await login(second, alva.email, PASSWORD)).ok()).toBe(true);
  await second.goto('/');
  await expect(second.getByRole('heading', { level: 1 })).toBeVisible();

  const page = alva.page;
  await openMore(alva);
  await page.getByRole('button', { name: 'Name ändern' }).click();
  await dialog(page).getByLabel('Dein Name').fill('Alva Ahorn');
  await dialog(page).getByRole('button', { name: 'Speichern' }).click();
  await expect(toast(page, 'Name geändert.')).toBeVisible();
  await openMore(bodo);
  await expect(memberRow(bodo.page, 'Alva Ahorn')).toContainText('Admin');

  // AK-A-7b: falsches bisheriges Passwort am Feld. AK-A-7c: zu häufiges neues Passwort.
  await page.getByRole('button', { name: 'Passwort ändern' }).click();
  const form = page.getByRole('dialog', { name: 'Passwort ändern' });
  await form.getByLabel('Bisheriges Passwort').fill('falsch-falsch-1');
  await form.getByLabel('Neues Passwort').fill(NEW_PASSWORD);
  await form.getByRole('button', { name: 'Ändern' }).click();
  await expect(form.getByLabel('Bisheriges Passwort')).toHaveAttribute('aria-invalid', 'true');
  await form.getByLabel('Bisheriges Passwort').fill(PASSWORD);
  await form.getByLabel('Neues Passwort').fill('password');
  await form.getByRole('button', { name: 'Ändern' }).click();
  await expect(form.getByLabel('Neues Passwort')).toHaveAttribute('aria-invalid', 'true');

  // AK-A-7a, 7d: Dieses Gerät bleibt angemeldet, das zweite nicht.
  await form.getByLabel('Neues Passwort').fill(NEW_PASSWORD);
  await form.getByRole('button', { name: 'Ändern' }).click();
  await expect(toast(page, 'Passwort geändert. Andere Geräte wurden abgemeldet.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Mehr' })).toBeVisible();
  await second.reload();
  await expect(welcome(second)).toBeVisible();
  expect((await login(second, alva.email, PASSWORD)).status()).toBe(401);
  expect((await login(second, alva.email, NEW_PASSWORD)).ok()).toBe(true);

  // AK-A-3b: „Alle Anmeldungen beenden“ trifft auch das zweite Gerät.
  await page.getByRole('button', { name: 'Alle Anmeldungen beenden' }).click();
  await dialog(page).getByRole('button', { name: 'Alle beenden' }).click();
  await expect(welcome(page)).toBeVisible();
  expect((await second.request.get('/api/auth/me')).status()).toBe(401);
});

test('WG verwalten: neuer Code, Admin, Entfernen und Rückgängig @handy', async ({
  newFlat,
  newPage,
}) => {
  const [alva, bodo, cleo] = (await newFlat(['Alva', 'Bodo', 'Cleo'])) as [Person, Person, Person];
  await createTask(alva, 'Bad putzen', cleo);
  const page = alva.page;

  // AK-A-5a, 5b: Mitglieder sehen Code und Rollen, aber keine Verwaltung.
  await openMore(bodo);
  await expect(memberRow(bodo.page, 'Alva')).toContainText('Admin');
  await expect(bodo.page.getByRole('button', { name: 'Neuer Code' })).toHaveCount(0);
  await expect(bodo.page.getByRole('button', { name: /entfernen$/ })).toHaveCount(0);
  const refused = await bodo.page.request.post('/api/wg/code', { headers, data: {} });
  expect(refused.status()).toBe(403);

  await openMore(alva);
  const oldCode = await page.locator('.wg-invite__code').innerText();
  await page.getByRole('button', { name: 'Neuer Code' }).click();
  await dialog(page).getByRole('button', { name: 'Neuer Code' }).click();
  await expect(toast(page, 'Neuer Einladungscode erstellt.')).toBeVisible();
  await expect(page.locator('.wg-invite__code')).not.toHaveText(oldCode);

  // AK-A-4d: Der alte Code gilt nicht mehr.
  const guest = await newPage();
  await guest.request.post('/api/auth/register', {
    headers,
    data: { name: 'Gast', email: `e2e-${Date.now()}-gast@beispiel.test`, password: PASSWORD },
  });
  expect((await join(guest, oldCode)).status()).toBe(404);

  // AK-A-5d: Entfernen mit Nachfrage, die Aufgaben gehen an die anderen (R2), Zugriff ist weg.
  await page.getByRole('button', { name: 'Cleo entfernen' }).click();
  await expect(dialog(page)).toContainText('sieht die WG dann nicht mehr');
  await dialog(page).getByRole('button', { name: 'Entfernen' }).click();
  await expect(toast(page, 'Cleo wurde entfernt. Eine Aufgabe wurde neu verteilt.')).toBeVisible();
  await expect(memberRow(page, 'Cleo')).toHaveCount(0);
  expect((await findTask(alva, 'Bad putzen')).assignee.id).not.toBe(cleo.userId);
  expect((await cleo.page.request.get('/api/tasks')).status()).toBe(409);
  await cleo.page.goto('/');
  await expect(onboarding(cleo.page)).toBeVisible();
  // Bedrohungsmodell T12: Ein Hinweis sagt, dass der Code noch gilt, und führt zum neuen.
  const hint = page.getByText('Cleo kann mit dem alten Code wieder beitreten.');
  await expect(hint).toBeVisible();

  // AK-A-5e
  await toast(page, 'Cleo wurde entfernt.').getByRole('button', { name: 'Rückgängig' }).click();
  await expect(memberRow(page, 'Cleo')).toContainText('Mitglied');
  await expect.poll(async () => (await findTask(alva, 'Bad putzen')).assignee.id).toBe(cleo.userId);
  await expect(hint).toBeHidden();

  // AK-A-5c: Bodo wird Admin und sieht die Verwaltung.
  await page.getByRole('button', { name: 'Bodo zum Admin machen' }).click();
  await dialog(page).getByRole('button', { name: 'Zum Admin machen' }).click();
  await expect(toast(page, 'Bodo ist jetzt Admin.')).toBeVisible();
  await expect(memberRow(page, 'Bodo')).toContainText('Admin');
  // Bodos Seite ist seit dem Anfang offen: Der Bereichswechsel genügt, ohne neu zu laden.
  await expect(bodo.page.getByRole('button', { name: 'Neuer Code' })).toHaveCount(0);
  await navLink(bodo.page, 'Kosten').click();
  await navLink(bodo.page, 'Mehr').click();
  await expect(bodo.page.getByRole('button', { name: 'Neuer Code' })).toBeVisible();

  // Über den Hinweis zum neuen Code: Der bisherige gilt nicht mehr, der Hinweis ist weg.
  const current = await page.locator('.wg-invite__code').innerText();
  await page.getByRole('button', { name: 'Cleo entfernen' }).click();
  await dialog(page).getByRole('button', { name: 'Entfernen' }).click();
  await page.getByRole('button', { name: 'Neuen Code erstellen' }).click();
  await dialog(page).getByRole('button', { name: 'Neuer Code' }).click();
  await expect(page.locator('.wg-invite__code')).not.toHaveText(current);
  await expect(hint).toBeHidden();
  expect((await join(cleo.page, current)).status()).toBe(404);
});

test('WG verlassen: Mitglied, letzter Admin, letztes Mitglied @handy', async ({ newFlat }) => {
  const [alva, bodo, cleo] = (await newFlat(['Alva', 'Bodo', 'Cleo'])) as [Person, Person, Person];
  await createTask(alva, 'Flur saugen', cleo);
  await openMore(alva);
  const code = await alva.page.locator('.wg-invite__code').innerText();

  // AK-A-6a: Mitglied geht, Aufgaben wandern, das Konto bleibt.
  await leave(cleo, 'Deine offenen Aufgaben gehen an die anderen');
  await expect(toast(cleo.page, 'Du hast die WG verlassen. Eine Aufgabe ging an die anderen.')).toBeVisible();
  expect((await findTask(alva, 'Flur saugen')).assignee.id).not.toBe(cleo.userId);

  // AK-A-6b: Der letzte Admin geht, das am längsten beigetretene Mitglied übernimmt.
  await leave(alva, 'Bodo wird Admin');
  expect(await role(bodo)).toBe('admin');

  // AK-A-6d: Wer wiederkommt, ist kein Admin.
  expect((await join(cleo.page, code)).ok()).toBe(true);
  expect(await role(cleo)).toBe('member');
  await leave(cleo, 'Deine offenen Aufgaben');

  // AK-A-6c: Das letzte Mitglied geht, die WG wird gelöscht und der Code gilt nicht mehr.
  await leave(bodo, 'Du bist das letzte Mitglied');
  await expect(toast(bodo.page, 'Du hast die WG verlassen. Sie wurde gelöscht.')).toBeVisible();
  expect((await join(alva.page, code)).status()).toBe(404);
});
