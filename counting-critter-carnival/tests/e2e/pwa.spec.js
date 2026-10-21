import { test, expect } from './helpers.js';

test('a warmed install reloads offline with its required assets', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
  await expect(page.locator('.hero-zombie')).toBeVisible();
  await context.setOffline(false);
});
