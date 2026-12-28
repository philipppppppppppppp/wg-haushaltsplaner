/*
 * Kosten und Ausgleich (US-F4-1 bis US-F5-2) gegen den echten Server und die echte Datenbank:
 * erfassen, ändern, löschen, auswerten, ausgleichen, gleichzeitige Zugriffe, Ehemalige.
 */
import type { Page } from '@playwright/test';
import {
  agePayments,
  balances,
  call,
  createExpense,
  expect,
  navLink,
  settlement,
  test,
  toast,
  today,
  type Person,
} from './support.js';

/** „Kosten“ in einer Ansicht öffnen (frisch vom Server). */
async function openCosts(person: Person, view: 'ausgaben' | 'uebersicht' | 'ausgleich') {
  await person.page.goto(`/kosten?ansicht=${view}`);
  await expect(person.page.getByRole('heading', { level: 1, name: 'Kosten' })).toBeVisible();
}

const row = (page: Page, title: string) =>
  page.getByRole('main').getByRole('button', { name: new RegExp(title) });

const balanceRow = (page: Page, name: string) =>
  page.locator('.wg-balance').filter({ has: page.locator('b', { hasText: name }) });

const payButtons = (page: Page) => page.getByRole('button', { name: /^Bezahlt:/ });

test('Ausgabe erfassen, ändern, löschen und rückgängig @handy', async ({ newFlat }) => {
  const people = await newFlat(['Alva', 'Bodo', 'Cleo']);
  const [alva, bodo] = people as [Person, Person];
  const page = alva.page;
  await page.goto('/');
  await navLink(page, 'Kosten').click();
  await expect(page.getByRole('heading', { name: 'Keine Ausgaben' })).toBeVisible();

  // AK-F4-1a, 1b, 1d: 10,00 € auf drei ergeben 3,34 / 3,33 / 3,33.
  await page.getByRole('button', { name: 'Neue Ausgabe', exact: true }).click();
  const create = page.getByRole('dialog', { name: 'Neue Ausgabe' });
  await expect(create.getByLabel('Betrag in €')).toBeFocused();
  await create.getByLabel('Betrag in €').fill('10,00');
  await create.getByLabel('Wofür?').fill('Wocheneinkauf');
  await create.getByRole('button', { name: 'Ausgabe speichern' }).click();
  await expect(toast(page, '10,00 € für „Wocheneinkauf“ erfasst.')).toBeVisible();
  await expect(row(page, 'Wocheneinkauf')).toContainText('dein Teil 3,34 €');
  await expect(page.getByText('bisher 10,00 € ausgegeben')).toBeVisible();
  await openCosts(bodo, 'ausgaben');
  await expect(row(bodo.page, 'Wocheneinkauf')).toContainText('von Alva, für alle');
  await expect(row(bodo.page, 'Wocheneinkauf')).toContainText('dein Teil 3,33 €');
  expect(await balances(alva)).toEqual([666, -333, -333]);

  // AK-F4-1e: Bodo ändert Betrag und Beteiligte, die Salden rechnen neu.
  await row(bodo.page, 'Wocheneinkauf').click();
  const edit = bodo.page.getByRole('dialog', { name: 'Ausgabe bearbeiten' });
  await edit.getByLabel('Betrag in €').fill('12,00');
  await edit.getByRole('checkbox', { name: /Cleo/ }).uncheck();
  await edit.getByRole('button', { name: 'Speichern' }).click();
  await expect(toast(bodo.page, 'Ausgabe gespeichert.')).toBeVisible();
  await expect(row(bodo.page, 'Wocheneinkauf')).toContainText('für Alva, dich');
  await expect(row(bodo.page, 'Wocheneinkauf')).toContainText('dein Teil 6,00 €');
  expect(await balances(alva)).toEqual([600, -600, 0]);

  // AK-F4-2a: erst Bestätigung, dann fehlt sie in Liste, Auswertung und Salden.
  await openCosts(alva, 'ausgaben');
  await row(page, 'Wocheneinkauf').click();
  await page.getByRole('button', { name: 'Ausgabe löschen' }).click();
  const confirm = page.getByRole('dialog', { name: 'Ausgabe löschen?' });
  await expect(confirm.getByRole('button', { name: 'Abbrechen' })).toBeFocused();
  await confirm.getByRole('button', { name: 'Löschen' }).click();
  await expect(toast(page, 'Ausgabe gelöscht.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Keine Ausgaben' })).toBeVisible();
  await expect(page.getByText('bisher 0,00 € ausgegeben')).toBeVisible();
  expect(await balances(alva)).toEqual([0, 0, 0]);

  // AK-F4-2b: unverändert wieder da.
  await toast(page, 'Ausgabe gelöscht.').getByRole('button', { name: 'Rückgängig' }).click();
  await expect(row(page, 'Wocheneinkauf')).toContainText('dein Teil 6,00 €');
  expect(await balances(alva)).toEqual([600, -600, 0]);
});

/** Der 15. des Monats, der `back` Monate vor dem laufenden liegt. */
function monthsAgo(back: number): string {
  const [year, month] = today().split('-').map(Number) as [number, number];
  return new Date(Date.UTC(year, month - 1 - back, 15)).toISOString().slice(0, 10);
}

test('Filter, ältere Monate und Übersicht', async ({ newFlat }) => {
  const [alva, bodo] = (await newFlat(['Alva', 'Bodo'])) as [Person, Person];
  const both = [alva, bodo];
  await createExpense(alva, both, { amountCents: 90000, category: 'rent', title: 'Miete' });
  await createExpense(bodo, both, { amountCents: 2000, title: 'Obstkiste' });
  await createExpense(alva, both, { amountCents: 500, category: 'leisure', title: 'Kino' });
  for (const back of [1, 2, 3]) {
    await createExpense(alva, both, { amountCents: 1000, title: `Alt ${back}`, date: monthsAgo(back) });
  }
  const page = alva.page;
  await openCosts(alva, 'ausgaben');

  // AK-F4-3a: zuerst 2 Monate, dann alle; Filter nach Kategorie mit gefilterter Summe.
  await expect(row(page, 'Alt 1')).toBeVisible();
  await expect(row(page, 'Alt 2')).toBeHidden();
  await page.getByRole('button', { name: 'Ältere Monate anzeigen (2)' }).click();
  await expect(row(page, 'Alt 3')).toBeVisible();
  const chips = page.getByRole('group', { name: 'Kategorie' });
  await chips.getByRole('button', { name: 'Freizeit' }).click();
  await expect(page.locator('.wg-rowbtn')).toHaveCount(1);
  await expect(row(page, 'Kino')).toContainText('dein Teil 2,50 €');
  await expect(page.locator('.wg-section-head')).toContainText('5,00 €');
  await chips.getByRole('button', { name: 'Haushalt' }).click();
  await expect(page.getByText('In dieser Kategorie gibt es noch nichts.')).toBeVisible();
  await chips.getByRole('button', { name: 'Alle' }).click();
  await expect(row(page, 'Obstkiste')).toBeVisible();

  // AK-F4-3b, 3c: Summen des Monats, Kategorien, Zahler, sechs Monate zur Wahl.
  await page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Übersicht' }).click();
  const kpi = page.locator('.wg-total');
  await expect(kpi.filter({ hasText: 'Gesamt' })).toContainText('925,00 €');
  await expect(kpi.filter({ hasText: 'Dein Anteil' })).toContainText('462,50 €');
  await expect(kpi.filter({ hasText: 'Ohne Miete' })).toContainText('25,00 €');
  const bars = page.locator('.wg-bar__label');
  await expect(bars.filter({ hasText: 'Miete' })).toContainText('900,00 €');
  await expect(bars.filter({ hasText: 'Lebensmittel' })).toContainText('20,00 €');
  await expect(bars.filter({ hasText: 'Freizeit' })).toContainText('5,00 €');
  await expect(bars.filter({ hasText: 'Du' })).toContainText('905,00 €');
  await expect(bars.filter({ hasText: 'Bodo' })).toContainText('20,00 €');
  const months = page.getByRole('group', { name: 'Monat', exact: true }).getByRole('button');
  await expect(months).toHaveCount(6);
  await months.nth(4).click();
  await expect(kpi.filter({ hasText: 'Gesamt' })).toContainText('10,00 €');
  // AK-F4-3d: ein Monat ohne Ausgaben.
  await months.nth(0).click();
  await expect(page.getByRole('heading', { name: /^Keine Ausgaben im / })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ausgabe erfassen' })).toBeVisible();
});

/** Vier Personen, Salden 45 / −15 / −25 / −5 €, also drei Vorschläge mit verschiedenen Beträgen. */
async function debtFlat(newFlat: (names: string[]) => Promise<Person[]>) {
  const people = await newFlat(['Alva', 'Bodo', 'Cleo', 'Dana']);
  const [alva, bodo, cleo, dana] = people as [Person, Person, Person, Person];
  await createExpense(alva, [bodo], { amountCents: 1500 });
  await createExpense(alva, [cleo], { amountCents: 2500 });
  await createExpense(alva, [dana], { amountCents: 500 });
  return { alva, bodo, cleo, dana };
}

test('alle Vorschläge bezahlen, bis jeder Saldo 0 ist, dann rückgängig @handy', async ({
  newFlat,
}) => {
  const { alva, bodo } = await debtFlat(newFlat);

  // AK-F5-2b: Unbeteiligte sehen fremde Überweisungen nur.
  await openCosts(bodo, 'ausgleich');
  await expect(payButtons(bodo.page)).toHaveCount(3);
  await expect(bodo.page.getByRole('button', { name: /^Bezahlt: Du an Alva/ })).toBeEnabled();
  await expect(bodo.page.getByRole('button', { name: /^Bezahlt: Cleo an Alva/ })).toBeDisabled();
  await expect(bodo.page.getByText('können bei fremden Überweisungen nur')).toBeVisible();

  const page = alva.page;
  await page.goto('/');
  await page.getByRole('link', { name: 'Wer schuldet wem?' }).click();
  await expect(balanceRow(page, 'Du')).toContainText('bekommst 45,00 €');
  await expect(balanceRow(page, 'Cleo')).toContainText('schuldet 25,00 €');
  await expect(page.getByText('3 Überweisungen reichen')).toBeVisible();

  for (const [left, name] of [
    [2, 'Cleo'],
    [1, 'Bodo'],
    [0, 'Dana'],
  ] as const) {
    await page.getByRole('button', { name: new RegExp(`^Bezahlt: ${name} an Du`) }).click();
    await expect(toast(page, `${name} an Alva`)).toBeVisible();
    await expect(payButtons(page)).toHaveCount(left);
  }
  // AK-F5-2a, 1a, 2e.
  await expect(page.getByRole('heading', { name: 'Alles ausgeglichen' })).toBeVisible();
  await expect(page.locator('.wg-balance').filter({ hasText: 'ausgeglichen' })).toHaveCount(4);
  await expect(page.locator('.wg-mini li')).toHaveCount(3);
  expect(await balances(alva)).toEqual([0, 0, 0, 0]);

  // AK-F5-2d: Die letzte Zahlung zurücknehmen.
  await toast(page, 'Dana an Alva').getByRole('button', { name: 'Rückgängig' }).click();
  await expect(payButtons(page)).toHaveCount(1);
  await expect(balanceRow(page, 'Dana')).toContainText('schuldet 5,00 €');
  await expect(page.locator('.wg-mini li')).toHaveCount(2);
  expect(await balances(alva)).toEqual([500, 0, 0, -500]);
});

test('zwei Personen gleichzeitig: veralteter Vorschlag bucht nichts (AK-F5-2c)', async ({
  newFlat,
}) => {
  const { alva, bodo, cleo } = await debtFlat(newFlat);
  await openCosts(alva, 'ausgleich');
  await openCosts(bodo, 'ausgleich');
  await openCosts(cleo, 'ausgleich');

  await bodo.page.getByRole('button', { name: /^Bezahlt: Du an Alva/ }).click();
  await expect(toast(bodo.page, 'Bodo an Alva')).toBeVisible();

  // Alva sieht den Vorschlag noch und tippt darauf.
  await alva.page.getByRole('button', { name: /^Bezahlt: Bodo an Du/ }).click();
  await expect(toast(alva.page, 'Inzwischen wurde eine Zahlung')).toContainText(
    'Die Ansicht wurde neu geladen.',
  );
  await expect(payButtons(alva.page)).toHaveCount(2);
  expect((await settlement(alva)).payments).toHaveLength(1);

  // Inzwischen ändern sich die Salden durch eine neue Ausgabe.
  await openCosts(cleo, 'ausgleich');
  await expect(payButtons(cleo.page)).toHaveCount(2);
  await createExpense(cleo, [alva], { amountCents: 1000 });
  await cleo.page.getByRole('button', { name: /^Bezahlt: Du an Alva/ }).click();
  await expect(toast(cleo.page, 'Die Salden haben sich geändert.')).toContainText(
    'Die Ansicht wurde neu geladen.',
  );
  await expect(cleo.page.getByRole('button', { name: /^Bezahlt: Du an Alva, 15,00/ })).toBeVisible();
  expect((await settlement(alva)).payments).toHaveLength(1);
});

test('derselbe Vorschlag entsteht neu: veraltete Anzeige bucht auch nach 60 s nichts (AK-F5-2c)', async ({
  newFlat,
}) => {
  const people = await newFlat(['Alva', 'Bodo', 'Cleo', 'Dana', 'Emil']);
  const [alva, bodo, cleo, dana, emil] = people as [Person, Person, Person, Person, Person];
  // Nachdem Cleo 2,00 € an Alva gezahlt hat, schlägt R9 genau diese Zahlung noch einmal vor.
  await createExpense(alva, [bodo], { amountCents: 600 });
  await createExpense(alva, [cleo], { amountCents: 400 });
  await createExpense(dana, [cleo], { amountCents: 200 });
  await createExpense(dana, [emil], { amountCents: 800 });
  await openCosts(alva, 'ausgleich');
  await openCosts(cleo, 'ausgleich');
  const own = cleo.page.getByRole('button', { name: /^Bezahlt: Du an Alva, 2,00/ });
  const other = alva.page.getByRole('button', { name: /^Bezahlt: Cleo an Du, 2,00/ });
  await expect(other).toBeVisible();

  await own.click();
  await expect(toast(cleo.page, 'Cleo an Alva')).toBeVisible();
  await expect(cleo.page.locator('.wg-mini li')).toHaveCount(1);
  // Doppeltipp, der die schon neu geladene Anzeige trifft: derselbe Vorschlag steht wieder da.
  await own.click();
  await expect(toast(cleo.page, 'gerade schon gebucht')).toBeVisible();
  expect((await settlement(alva)).payments).toHaveLength(1);

  // Alvas Anzeige stammt von vor der Zahlung; die 60 Sekunden sind vorbei.
  agePayments(cleo.userId, 2);
  await other.click();
  await expect(toast(alva.page, 'Inzwischen wurde eine Zahlung')).toContainText(
    'Die Ansicht wurde neu geladen.',
  );
  await expect(alva.page.locator('.wg-mini li')).toHaveCount(1);
  expect((await settlement(alva)).payments).toHaveLength(1);
  expect(await balances(alva)).toEqual([800, -600, -400, 1000, -800]);

  // Auf der neu geladenen Anzeige ist die zweite Zahlung eine bewusste Entscheidung.
  await other.click();
  await expect(alva.page.locator('.wg-mini li')).toHaveCount(2);
  expect((await settlement(alva)).payments).toHaveLength(2);
});

test('ehemaliges Mitglied: bleibt mit Saldo sichtbar, alte Ausgabe änderbar, nicht neu wählbar', async ({
  newFlat,
}) => {
  const people = await newFlat(['Alva', 'Bodo', 'Cleo']);
  const [alva, bodo, cleo] = people as [Person, Person, Person];
  await createExpense(alva, people, { amountCents: 3000, title: 'Grillabend' });
  await call(cleo.page, 'post', '/api/wg/leave', {});

  // AK-F5-1b
  const page = alva.page;
  await openCosts(alva, 'ausgleich');
  await expect(balanceRow(page, 'Ehemaliges Mitglied')).toContainText('schuldet 10,00 €');

  // AK-F4-1e: bleibt beteiligt, die Centteilung behält den Platz.
  await openCosts(alva, 'ausgaben');
  await row(page, 'Grillabend').click();
  const edit = page.getByRole('dialog', { name: 'Ausgabe bearbeiten' });
  await expect(edit.getByRole('checkbox', { name: /Ehemaliges Mitglied/ })).toBeChecked();
  await edit.getByLabel('Betrag in €').fill('31,00');
  await edit.getByRole('button', { name: 'Speichern' }).click();
  await expect(toast(page, 'Ausgabe gespeichert.')).toBeVisible();
  expect(await balances(alva)).toEqual([2066, -1033, -1033]);

  await page.getByRole('button', { name: 'Neue Ausgabe', exact: true }).click();
  const create = page.getByRole('dialog', { name: 'Neue Ausgabe' });
  await expect(create.getByRole('checkbox')).toHaveCount(2);
  await expect(create.getByLabel('Bezahlt von').locator('option')).toHaveText(['Ich', 'Bodo']);
  await page.keyboard.press('Escape');
  await expect(create).toBeHidden();

  // AK-F5-2b: Die verbleibende Seite trägt die Zahlung ein; danach ist die Person nicht mehr dabei.
  await openCosts(alva, 'ausgleich');
  await page.getByRole('button', { name: /^Bezahlt: Ehemaliges Mitglied an Du/ }).click();
  await expect(payButtons(page)).toHaveCount(1);
  await expect(balanceRow(page, 'Ehemaliges Mitglied')).toHaveCount(0);
  await openCosts(bodo, 'ausgleich');
  await expect(balanceRow(bodo.page, 'Du')).toContainText('schuldest 10,33 €');
});
