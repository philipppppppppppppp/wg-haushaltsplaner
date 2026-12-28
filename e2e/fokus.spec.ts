/*
 * #57: Dialoge, die erst laden, setzen den Fokus auf das erste Feld, sobald es erscheint, nehmen
 * ihn aber niemandem weg, der inzwischen geklickt oder Tab gedrückt hat. Statt einer festen
 * Verzögerung hält der Test die Antwort von /api/tasks an, bis er sie freigibt.
 */
import type { Locator, Page } from '@playwright/test';
import { createTask, expect, test, type Person } from './support.js';

async function holdTasks(page: Page): Promise<() => void> {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/tasks', async (route) => {
    await gate;
    await route.continue();
  });
  return release;
}

type Meanwhile = [string, (dialog: Locator) => Promise<void>, boolean];

const CASES: Meanwhile[] = [
  ['nichts getan', async () => {}, true],
  ['auf die Überschrift geklickt', (dialog) => dialog.getByRole('heading').click(), false],
  ['Tab gedrückt', (dialog) => dialog.page().keyboard.press('Tab'), false],
];

for (const [path, button, field] of [
  ['/duelle', 'Herausfordern', 'Gegen wen?'],
  ['/tausch', 'Tausch anbieten', 'Deine Aufgabe'],
] as const) {
  for (const [what, act, focused] of CASES) {
    test(`„${button}“, während des Ladens ${what} (#57)`, async ({ newFlat }) => {
      const [alva] = (await newFlat(['Alva', 'Bodo'])) as [Person];
      await createTask(alva, 'Küche wischen', alva);
      const page = alva.page;
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const release = await holdTasks(page);
      const opener = page.getByRole('button', { name: button, exact: true });
      await opener.press('Enter');
      const dialog = page.getByRole('dialog', { name: button });
      await expect(dialog.getByRole('button', { name: 'Schließen' })).toBeFocused();
      await expect(dialog.getByLabel(field)).toHaveCount(0);
      await act(dialog);
      release();
      await expect(dialog.getByLabel(field)).toBeVisible();
      if (focused) await expect(dialog.getByLabel(field)).toBeFocused();
      else await expect(dialog.getByLabel(field)).not.toBeFocused();
      await page.keyboard.press('Escape');
      await expect(opener).toBeFocused();
    });
  }
}
