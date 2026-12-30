import { expect, test } from '@playwright/test';

test('manifest lists every entry and links resolve', async ({ page }) => {
  await page.goto('./manifest');
  await expect(page.getByRole('heading', { name: 'Koray Kachar' })).toBeVisible();
  const links = page.locator('ol a');
  expect(await links.count()).toBeGreaterThanOrEqual(5);
  await links.first().click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('ship shows the manifest console without WebGL', async ({ page }) => {
  await page.goto('./?lofi');
  await expect(page.getByText('Manifest', { exact: true })).toBeVisible();
});
