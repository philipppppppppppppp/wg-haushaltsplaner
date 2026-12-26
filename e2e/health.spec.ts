import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('Startseite erreicht den Server und hat keine schweren axe-Befunde', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'WG-Haushaltsplaner' })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Server: erreichbar');

  // Q-IA-1: WCAG 2.2 AA, keine schweren oder kritischen Befunde.
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const severe = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(severe).toEqual([]);
});
