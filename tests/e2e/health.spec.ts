import { expect, test } from '@playwright/test';

test('homepage and health endpoint respond with connected database', async ({ page, request }) => {
  const health = await request.get('/api/health');
  expect(health.status()).toBe(200);
  const payload = await health.json();
  expect(payload.success).toBe(true);
  expect(payload.data.service).toBe('quickora-web');
  expect(payload.data.database).toBe('connected');

  await page.goto('/');
  await expect(page.getByRole('link', { name: /QUICKORA/i }).first()).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});
