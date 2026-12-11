import { expect, test } from '@playwright/test';

test('complete cross-portal customer checkout -> warehouse pick/pack/dispatch -> rider OTP delivery -> delivered', async ({
  browser,
}) => {
  test.setTimeout(90000);
  const customerContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const warehouseContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const deliveryContext = await browser.newContext({ viewport: { width: 412, height: 860 } });

  const customerPage = await customerContext.newPage();
  const warehousePage = await warehouseContext.newPage();
  const deliveryPage = await deliveryContext.newPage();

  try {
    // 1. Customer logs in on /auth/login
    await customerPage.goto('/auth/login');
    await customerPage.getByLabel('Email or 10-digit Mobile').fill('customer@quickora.in');
    await customerPage.getByPlaceholder('Enter your password').fill('Quickora@123');
    await customerPage.getByRole('button', { name: 'Sign In' }).click();
    await customerPage.waitForURL('**/', { timeout: 15000 });

    // 2. Customer adds product from live storefront & proceeds to checkout
    const initCartPromise = customerPage.waitForResponse(
      (res) => res.url().includes('/api/cart') && res.request().method() === 'GET'
    );
    await customerPage.goto('/products');
    await initCartPromise;
    const addPromise = customerPage.waitForResponse(
      (res) => res.url().includes('/api/cart/items') && res.request().method() === 'POST'
    );
    await customerPage.getByRole('button', { name: 'ADD', exact: true }).first().click();
    const addRes = await addPromise;
    expect(addRes.status()).toBe(200);

    await customerPage.goto('/checkout');
    await expect(customerPage.getByText('Order Bill Summary')).toBeVisible();
    const placeOrderBtn = customerPage.getByRole('button', { name: /Place Order \(COD\)/i });
    await expect(placeOrderBtn).toBeEnabled({ timeout: 10000 });
    await placeOrderBtn.click();

    // 3. Lands on /account/orders/[id]/tracking -> reads Order Number & 4-digit Handover PIN
    await customerPage.waitForURL('**/account/orders/**/tracking', { timeout: 15000 });
    const trackingUrl = customerPage.url();

    const pinBox = customerPage.locator('span.font-mono.tracking-widest');
    await expect(pinBox).toBeVisible();
    const deliveryOtp = (await pinBox.innerText()).trim();
    expect(deliveryOtp).toMatch(/^\d{4}$/);

    const consignmentHeading = await customerPage
      .locator('text=/QK-\\d{4}-\\d+-C\\d+/')
      .first()
      .innerText();
    const childOrderNumber = consignmentHeading.match(/QK-\d{4}-\d+-C\d+/)?.[0];
    expect(childOrderNumber).toBeTruthy();

    // 4. Delivery Partner ensures shift is ONLINE before warehouse rider dispatch
    await deliveryPage.goto('/delivery/login');
    await deliveryPage.getByLabel('Email or 10-digit Mobile').fill('rider@quickora.in');
    await deliveryPage.getByPlaceholder('Enter your password').fill('Quickora@123');
    await deliveryPage.getByRole('button', { name: 'Sign In' }).click();
    await deliveryPage.waitForURL('**/delivery/dashboard', { timeout: 15000 });

    const goOnlineBtn = deliveryPage.getByRole('button', { name: /Go Online/i });
    if (await goOnlineBtn.isVisible()) {
      await goOnlineBtn.click();
      await expect(deliveryPage.getByRole('button', { name: /Go Offline/i })).toBeVisible({
        timeout: 10000,
      });
    }

    // 5. Warehouse Manager signs in, picks, packs, marks Ready for Pickup & Dispatches Rider
    await warehousePage.goto('/warehouse/login');
    await warehousePage.getByLabel('Email or 10-digit Mobile').fill('wh.manager@quickora.in');
    await warehousePage.getByPlaceholder('Enter your password').fill('Quickora@123');
    await warehousePage.getByRole('button', { name: 'Sign In' }).click();
    await warehousePage.waitForURL('**/warehouse/dashboard', { timeout: 15000 });

    await warehousePage.goto('/warehouse/orders/incoming');
    const incomingRow = warehousePage.locator('tr', { hasText: childOrderNumber! }).first();
    await expect(incomingRow).toBeVisible({ timeout: 10000 });
    await incomingRow.getByRole('link').first().click();

    await warehousePage.waitForURL('**/warehouse/picking/**', { timeout: 10000 });
    await warehousePage.getByRole('button', { name: /Claim & Start Picking/i }).click();

    const checkboxes = warehousePage.locator('input[type="checkbox"]');
    const boxCount = await checkboxes.count();
    for (let i = 0; i < boxCount; i += 1) {
      await checkboxes.nth(i).check();
    }

    await warehousePage.getByRole('button', { name: /Complete Pick & Seal Pack/i }).click();
    await warehousePage.getByRole('button', { name: /Mark Ready for Rider Pickup/i }).click();
    await expect(warehousePage.getByText(/READY FOR PICKUP/i).first()).toBeVisible({
      timeout: 10000,
    });

    await warehousePage.goto('/warehouse/ready-for-pickup');
    const readyRow = warehousePage.locator('tr', { hasText: childOrderNumber! }).first();
    await expect(readyRow).toBeVisible({ timeout: 10000 });
    await readyRow.getByRole('button', { name: /Dispatch Rider/i }).click();
    await expect(warehousePage.getByText(/ASSIGNED TO DELIVERY/i).first()).toBeVisible({
      timeout: 10000,
    });

    // 6. Delivery Partner accepts offer, picks up, starts transit, verifies customer OTP
    await deliveryPage.reload();
    await expect(deliveryPage.getByText(childOrderNumber!)).toBeVisible({ timeout: 10000 });
    const acceptBtn = deliveryPage.getByRole('button', { name: /Accept/i }).first();
    if (await acceptBtn.isVisible()) {
      await acceptBtn.click();
    }

    await deliveryPage.getByRole('link', { name: /Continue Trip/i }).first().click();
    await deliveryPage.waitForURL('**/delivery/assignments/**', { timeout: 10000 });

    await deliveryPage.getByRole('button', { name: /Confirm Order Pickup at Dark Store/i }).click();
    await deliveryPage.getByRole('button', { name: /Start Navigation — Out for Delivery/i }).click();

    const codCheckbox = deliveryPage.getByLabel(/I confirm I collected exact cash/i);
    if (await codCheckbox.isVisible()) {
      await codCheckbox.check();
    }
    await deliveryPage.getByPlaceholder('Enter 4-digit PIN').fill(deliveryOtp);
    await deliveryPage.getByRole('button', { name: /Verify OTP & Complete Delivery/i }).click();

    await expect(deliveryPage.getByText('DELIVERED').first()).toBeVisible({ timeout: 10000 });

    // 7. Customer reloads tracking page and sees final DELIVERED state
    await customerPage.goto(trackingUrl);
    await expect(customerPage.getByText('DELIVERED').first()).toBeVisible({ timeout: 10000 });
  } finally {
    await customerContext.close();
    await warehouseContext.close();
    await deliveryContext.close();
  }
});
