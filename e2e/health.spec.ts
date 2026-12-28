import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('Startseite erreicht den Server und hat keine schweren axe-Befunde', async ({ page }) => {
  const health = await page.request.get('/api/health');
  expect(health.ok()).toBe(true);
  // Der wirklich gestartete Server hält Verbindungen 65 s offen.
  expect(health.headers()['keep-alive']).toBe('timeout=65');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'WG-Planer' })).toBeVisible();

  // Q-IA-1: WCAG 2.2 AA, keine schweren oder kritischen Befunde.
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const severe = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(severe).toEqual([]);
});
