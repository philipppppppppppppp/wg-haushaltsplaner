/* Einkaufsliste und Abrechnen (US-F6-1, US-F6-2) mit zwei Personen in eigenen Browserfenstern. */
import type { Page } from '@playwright/test';
import {
  addItem,
  balances,
  expect,
  navLink,
  shoppingItems,
  test,
  toast,
  type Person,
} from './support.js';

async function openShopping(person: Person) {
  await person.page.goto('/einkauf');
  await expect(person.page.getByRole('heading', { name: 'Noch zu kaufen' })).toBeVisible();
}

async function openExpenses(page: Page) {
  await navLink(page, 'Kosten').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Kosten' })).toBeVisible();
}

const amountField = (page: Page) => page.getByLabel('Was hast du bezahlt? (in €)');

async function startCheckout(page: Page, amount: string) {
  await page.getByRole('button', { name: 'Einkauf abrechnen' }).click();
  await expect(amountField(page)).toBeFocused();
  await amountField(page).fill(amount);
}

const submitCheckout = (page: Page) =>
  page.getByRole('dialog').getByRole('button', { name: 'Abrechnen' }).click();

test('Liste pflegen, abrechnen wird Ausgabe und ändert die Salden, rückgängig @handy', async ({
  newFlat,
}) => {
  const [alva, bodo] = (await newFlat(['Alva', 'Bodo'])) as [Person, Person];
  const page = alva.page;
  await page.goto('/');
  await navLink(page, 'Einkauf').click();

  // AK-F6-1a, 1b
  await page.getByRole('textbox', { name: 'Artikel' }).fill('Haferflocken');
  await page.getByRole('textbox', { name: 'Menge' }).fill('500 g');
  await page.getByRole('textbox', { name: 'Menge' }).press('Enter');
  await expect(page.getByRole('textbox', { name: 'Artikel' })).toBeFocused();
  await page.getByRole('group', { name: 'Schnell hinzufügen' }).getByText('Milch').click();
  await expect(toast(page, 'Milch steht auf der Liste.')).toBeVisible();

  // AK-F6-1c: Bodo sieht beides und legt die Haferflocken in den Korb.
  await openShopping(bodo);
  await expect(bodo.page.getByText('500 g · von Alva')).toBeVisible();
  await bodo.page.getByRole('button', { name: 'Haferflocken in den Korb' }).click();
  await expect(bodo.page.getByText('1 offen · 1 im Korb')).toBeVisible();

  // AK-F6-1d
  await bodo.page.getByRole('button', { name: 'Milch entfernen' }).click();
  await bodo.page.getByRole('dialog').getByRole('button', { name: 'Entfernen' }).click();
  await expect(bodo.page.getByText('0 offen · 1 im Korb')).toBeVisible();
  await toast(bodo.page, 'Von der Liste entfernt.').getByRole('button', { name: 'Rückgängig' }).click();
  await expect(bodo.page.getByText('1 offen · 1 im Korb')).toBeVisible();

  // AK-F6-2a: Ausgabe auf alle, offene Artikel bleiben, Salden 3,75 / −3,75.
  await openShopping(alva);
  await startCheckout(page, '7,51');
  await submitCheckout(page);
  await expect(toast(page, 'Einkauf über 7,51 € gespeichert und auf 2 aufgeteilt.')).toBeVisible();
  await expect(page.getByText('1 offen · 0 im Korb')).toBeVisible();
  expect(await balances(alva)).toEqual([375, -375]);
  await openExpenses(page);
  const expense = page.getByRole('button', { name: /Einkauf: Haferflocken/ });
  await expect(expense).toContainText('von dir · für alle');
  await expect(expense).toContainText('dein Teil 3,76 €');
  await openCosts(bodo.page);
  await expect(bodo.page.getByText('schuldest 3,75 €')).toBeVisible();

  // AK-F6-2c: Ausgabe weg, Artikel wieder im Korb, Salden wie vorher.
  await openShopping(alva);
  await page.getByRole('button', { name: 'Milch in den Korb' }).click();
  await startCheckout(page, '2,00');
  await submitCheckout(page);
  await toast(page, 'Einkauf über 2,00 €').getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.getByText('0 offen · 1 im Korb')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Milch zurück auf die Liste' })).toBeVisible();
  expect(await balances(alva)).toEqual([375, -375]);
  await openExpenses(page);
  await expect(page.getByRole('button', { name: /Einkauf: Haferflocken/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Einkauf: Milch/ })).toHaveCount(0);
});

async function openCosts(page: Page) {
  await page.goto('/kosten?ansicht=ausgleich');
}

test('zwei Personen rechnen denselben Korb ab: nur eine Ausgabe (AK-F6-2b)', async ({
  newFlat,
}) => {
  const [alva, bodo] = (await newFlat(['Alva', 'Bodo'])) as [Person, Person];
  await addItem(alva, 'Kaffee', true);
  await openShopping(alva);
  await openShopping(bodo);
  await startCheckout(alva.page, '6,00');
  await startCheckout(bodo.page, '6,00');

  await submitCheckout(alva.page);
  await expect(toast(alva.page, 'Einkauf über 6,00 €')).toBeVisible();
  await submitCheckout(bodo.page);
  await expect(bodo.page.getByRole('dialog').getByRole('alert')).toContainText(
    'Im Korb liegt nichts (mehr).',
  );
  // Die Liste dahinter ist neu geladen.
  await bodo.page.getByRole('dialog').getByRole('button', { name: 'Abbrechen' }).click();
  await expect(bodo.page.getByRole('heading', { name: 'Liste ist leer' })).toBeVisible();
  expect(await shoppingItems(bodo)).toEqual([]);
  expect(await balances(alva)).toEqual([300, -300]);
});

test('der Korb ändert sich bei offenem Dialog: nichts wird gebucht, neuer Stand (AK-F6-2b)', async ({
  newFlat,
}) => {
  const [alva, bodo, cleo] = (await newFlat(['Alva', 'Bodo', 'Cleo'])) as [Person, Person, Person];
  await addItem(alva, 'Kaffee', true);
  await openShopping(alva);
  await openShopping(bodo);
  await startCheckout(bodo.page, '6,00');
  const dialog = bodo.page.getByRole('dialog', { name: 'Einkauf abrechnen' });
  const cart = dialog.getByRole('list', { name: 'Im Korb' });

  // Alva rechnet ab, danach legt Cleo Neues in den Korb.
  await startCheckout(alva.page, '6,00');
  await submitCheckout(alva.page);
  await expect(toast(alva.page, 'Einkauf über 6,00 €')).toBeVisible();
  await addItem(cleo, 'Eier', true);
  await expect(cart.getByRole('listitem')).toHaveText(['Kaffee']);

  await submitCheckout(bodo.page);
  await expect(dialog.getByRole('alert')).toContainText('Der Korb hat sich geändert.');
  await expect(cart.getByRole('listitem')).toHaveText(['Eier']);
  await expect(amountField(bodo.page)).toHaveValue('6,00');
  expect((await shoppingItems(bodo)).map((item) => item.name)).toEqual(['Eier']);
  expect(await balances(alva)).toEqual([400, -200, -200]);

  // Erst der bewusste zweite Tipp mit angepasstem Betrag bucht.
  await amountField(bodo.page).fill('3,00');
  await submitCheckout(bodo.page);
  await expect(toast(bodo.page, 'Einkauf über 3,00 €')).toBeVisible();
  expect(await shoppingItems(bodo)).toEqual([]);
  expect(await balances(alva)).toEqual([300, 0, -300]);
});
