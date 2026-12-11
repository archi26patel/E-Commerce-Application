import { expect, test } from '@playwright/test';

test('customer storefront browses catalog, adds to cart, and checks mobile responsiveness', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });

  // Wait for /api/cart initial fetch so React hydration is guaranteed complete
  const initialCartPromise = page.waitForResponse(
    (res) => res.url().includes('/api/cart') && res.request().method() === 'GET'
  );
  await page.goto('/');
  await initialCartPromise;

  await expect(page.getByText('Shop by Category')).toBeVisible();
  await expect(
    page.getByText('Ratnagiri Alphonso Mango (Naturally Ripened)').first()
  ).toBeVisible();

  // Add item directly from Homepage ProductCard without leaving page
  const addResponsePromise = page.waitForResponse(
    (res) => res.url().includes('/api/cart/items') && res.request().method() === 'POST'
  );
  await page.getByRole('button', { name: 'ADD', exact: true }).first().click();
  const addRes = await addResponsePromise;
  expect(addRes.status()).toBe(200);

  await expect(page.getByText(/Added to cart/i)).toBeVisible();

  // Navigate to Cart page
  await page.goto('/cart');
  await expect(page.getByRole('heading', { name: /Shopping Cart/i })).toBeVisible();
  await expect(page.getByText(/Bill Summary/i)).toBeVisible();

  // Mobile viewport responsiveness check
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/products');
  await expect(page.getByRole('heading', { name: 'All Products' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Filters/i })).toBeVisible();
});
