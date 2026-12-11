import { expect, test } from '@playwright/test';

test('protected portals redirect unauthenticated visitors and auth login renders cleanly', async ({
  page,
}) => {
  await page.goto('/admin/dashboard');
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Fdashboard/);
  await expect(page.getByText('Super Admin Console')).toBeVisible();

  await page.goto('/auth/login');
  await expect(page.getByRole('tab', { name: /Password/i })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Mobile OTP/i })).toBeVisible();

  await page.getByRole('button', { name: /Sign In/i }).click();
  await expect(page.getByText(/Email or mobile number is required/i)).toBeVisible();
});
