// @vitest-environment node
import { afterAll, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/lib/prisma';
import { LocationService } from '@/modules/location/location.service';
import { CatalogService } from '@/modules/products/catalog.service';
import { CartService } from '@/modules/cart/cart.service';

const cookieStore = new Map<string, string>();

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieStore.get(name);
      return value ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      cookieStore.set(name, value);
    },
    delete: (name: string) => {
      cookieStore.delete(name);
    },
  }),
  headers: async () => new Headers(),
}));

describe('Storefront Location, Catalog Availability & Cart Integration', () => {
  afterAll(async () => {
    const guestToken = cookieStore.get('quickora_guest_cart');
    if (guestToken) {
      await prisma.cart.deleteMany({ where: { guestToken } });
    }
    await prisma.$disconnect();
  });

  it('resolves location serviceability and reflects real per-warehouse stock differences', async () => {
    const mumbai = await LocationService.checkServiceability({ pincode: '400050' });
    expect(mumbai.serviceable).toBe(true);
    expect(mumbai.warehouses[0]?.code).toBe('WH-MUM-BND');

    const blr = await LocationService.checkServiceability({ pincode: '560038' });
    expect(blr.serviceable).toBe(true);
    expect(blr.warehouses[0]?.code).toBe('WH-BLR-IND');

    const unserviceable = await LocationService.checkServiceability({ pincode: '999999' });
    expect(unserviceable.serviceable).toBe(false);

    // Minimalist Sunscreen is stocked in Bengaluru (28) but NOT Mumbai (0)
    const sunscreenMumbai = await CatalogService.getProductBySlug(
      'minimalist-spf50-sunscreen',
      mumbai.location!.serviceableWarehouseIds,
      mumbai.location!.etaMinutes
    );
    expect(sunscreenMumbai?.variants[0]?.inStock).toBe(false);

    const sunscreenBlr = await CatalogService.getProductBySlug(
      'minimalist-spf50-sunscreen',
      blr.location!.serviceableWarehouseIds,
      blr.location!.etaMinutes
    );
    expect(sunscreenBlr?.variants[0]?.inStock).toBe(true);
    expect(sunscreenBlr?.variants[0]?.availableQuantity).toBeGreaterThan(0);
  });

  it('persists cart items, enforces stock limits, and applies QUICK50 coupon discount', async () => {
    const blr = await LocationService.checkServiceability({ pincode: '560038' });
    const sunscreen = await CatalogService.getProductBySlug(
      'minimalist-spf50-sunscreen',
      blr.location!.serviceableWarehouseIds,
      blr.location!.etaMinutes
    );
    const variant = sunscreen!.variants[0]!;

    const cart1 = await CartService.addItem(null, {
      variantId: variant.id,
      warehouseId: variant.warehouseId!,
      quantity: 1,
    });
    expect(cart1.itemCount).toBe(1);
    expect(cart1.pricing.subtotal).toBe(349);
    // Above 199 free delivery threshold
    expect(cart1.pricing.deliveryFee).toBe(0);
    expect(cart1.pricing.handlingFee).toBe(5);

    const withCoupon = await CartService.applyCoupon(null, 'QUICK50');
    expect(withCoupon.pricing.couponDiscount).toBe(50);
    expect(withCoupon.pricing.totalPayable).toBe(304);

    // Exceeding maxOrderQty rejected
    await expect(
      CartService.addItem(null, {
        variantId: variant.id,
        warehouseId: variant.warehouseId!,
        quantity: 20,
      })
    ).rejects.toThrow(/Maximum/i);
  });
});
