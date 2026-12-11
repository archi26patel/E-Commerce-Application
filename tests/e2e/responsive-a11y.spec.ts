import { expect, test } from '@playwright/test';

const PUBLIC_ROUTES = [
  '/',
  '/products',
  '/cart',
  '/location',
  '/auth/login',
  '/seller/login',
  '/admin/login',
  '/warehouse/login',
  '/delivery/login',
  '/support/login',
];

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
];

test('responsive layouts avoid horizontal overflow and maintain baseline accessibility across portals', async ({
  page,
}) => {
  test.setTimeout(90000);
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });

    for (const route of PUBLIC_ROUTES) {
      const response = await page.goto(route, { waitUntil: 'load' });
      expect(response?.status(), `${route} on ${vp.name}`).toBeLessThan(400);
      await page.locator('main, h1, form:visible, [role="main"]').first().waitFor({
        state: 'visible',
        timeout: 10000,
      });

      const metrics = await page.evaluate(() => {
        const overflowPx =
          document.documentElement.scrollWidth - document.documentElement.clientWidth;
        const missingAltCount = Array.from(document.querySelectorAll('img')).filter(
          (img) => !img.hasAttribute('alt')
        ).length;
        const hasMainOrHeading = Boolean(
          document.querySelector('main, h1, form, [role="main"]')
        );
        return { overflowPx, missingAltCount, hasMainOrHeading };
      });

      expect(metrics.hasMainOrHeading, `${route} missing content on ${vp.name}`).toBe(true);
      expect(metrics.missingAltCount, `${route} image missing alt on ${vp.name}`).toBe(0);
      expect(
        metrics.overflowPx,
        `${route} horizontal overflow (${metrics.overflowPx}px) on ${vp.name}`
      ).toBeLessThanOrEqual(4);
    }
  }
});
