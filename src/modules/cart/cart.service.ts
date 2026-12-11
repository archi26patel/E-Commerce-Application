import { cookies } from 'next/headers';
import { DiscountType, OrderStatus } from '@prisma/client';
import { GUEST_CART_COOKIE_NAME } from '@/constants';
import { prisma } from '@/lib/prisma';
import { generateOpaqueToken } from '@/lib/crypto/tokens';
import { BusinessRuleError, NotFoundError } from '@/lib/errors';
import { calculateDistanceKm } from '@/utils/geo';
import { roundCurrency } from '@/utils/format';

export interface CartSummaryDTO {
  cartId: string;
  itemCount: number;
  couponCode: string | null;
  couponMessage: string | null;
  groups: Array<{
    warehouseId: string;
    warehouseName: string;
    warehouseCity: string;
    items: Array<{
      id: string;
      variantId: string;
      productId: string;
      productSlug: string;
      productName: string;
      variantTitle: string;
      imageUrl: string;
      quantity: number;
      unitMrp: number;
      unitPrice: number;
      lineTotal: number;
      availableQuantity: number;
      inStock: boolean;
    }>;
  }>;
  pricing: {
    mrpTotal: number;
    subtotal: number;
    mrpSavings: number;
    couponDiscount: number;
    deliveryFee: number;
    handlingFee: number;
    totalPayable: number;
    freeDeliveryThreshold: number;
    amountToFreeDelivery: number;
  };
}

export class CartService {
  static async resolveOrCreateCart(userId: string | null): Promise<{
    cartId: string;
    guestToken: string | null;
  }> {
    const cookieStore = await cookies();
    const guestToken = cookieStore.get(GUEST_CART_COOKIE_NAME)?.value ?? null;

    if (userId) {
      let userCart = await prisma.cart.findUnique({ where: { userId } });
      if (!userCart) {
        userCart = await prisma.cart.create({ data: { userId } });
      }

      if (guestToken) {
        const guestCart = await prisma.cart.findUnique({
          where: { guestToken },
          include: { items: true },
        });
        if (guestCart && guestCart.id !== userCart.id && guestCart.items.length > 0) {
          for (const gItem of guestCart.items) {
            const existing = await prisma.cartItem.findUnique({
              where: {
                cartId_variantId_warehouseId: {
                  cartId: userCart.id,
                  variantId: gItem.variantId,
                  warehouseId: gItem.warehouseId,
                },
              },
            });
            if (existing) {
              await prisma.cartItem.update({
                where: { id: existing.id },
                data: { quantity: existing.quantity + gItem.quantity },
              });
            } else {
              await prisma.cartItem.create({
                data: {
                  cartId: userCart.id,
                  variantId: gItem.variantId,
                  warehouseId: gItem.warehouseId,
                  quantity: gItem.quantity,
                },
              });
            }
          }
          await prisma.cart.delete({ where: { id: guestCart.id } });
          cookieStore.delete(GUEST_CART_COOKIE_NAME);
        }
      }

      return { cartId: userCart.id, guestToken: null };
    }

    if (guestToken) {
      const existingGuest = await prisma.cart.findUnique({ where: { guestToken } });
      if (existingGuest) {
        return { cartId: existingGuest.id, guestToken };
      }
    }

    const newGuestToken = generateOpaqueToken(24);
    const createdCart = await prisma.cart.create({ data: { guestToken: newGuestToken } });
    cookieStore.set(GUEST_CART_COOKIE_NAME, newGuestToken, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60,
    });
    return { cartId: createdCart.id, guestToken: newGuestToken };
  }

  static async getHydratedCart(userId: string | null): Promise<CartSummaryDTO> {
    const { cartId } = await CartService.resolveOrCreateCart(userId);
    const cart = await prisma.cart.findUniqueOrThrow({
      where: { id: cartId },
      include: {
        items: {
          orderBy: { createdAt: 'asc' },
          include: {
            warehouse: true,
            variant: {
              include: {
                product: {
                  include: {
                    images: { orderBy: { sortOrder: 'asc' }, take: 1 },
                  },
                },
                inventories: true,
              },
            },
          },
        },
      },
    });

    const groupMap = new Map<string, CartSummaryDTO['groups'][number]>();
    let mrpTotal = 0;
    let subtotal = 0;
    let itemCount = 0;

    for (const item of cart.items) {
      const inv = item.variant.inventories.find((i) => i.warehouseId === item.warehouseId);
      const availableQuantity = inv?.availableQuantity ?? 0;
      const unitMrp = Number(item.variant.mrp);
      const unitPrice = Number(item.variant.sellingPrice);
      const lineTotal = roundCurrency(unitPrice * item.quantity);

      mrpTotal = roundCurrency(mrpTotal + unitMrp * item.quantity);
      subtotal = roundCurrency(subtotal + lineTotal);
      itemCount += item.quantity;

      let group = groupMap.get(item.warehouseId);
      if (!group) {
        group = {
          warehouseId: item.warehouseId,
          warehouseName: item.warehouse.name,
          warehouseCity: item.warehouse.city,
          items: [],
        };
        groupMap.set(item.warehouseId, group);
      }

      group.items.push({
        id: item.id,
        variantId: item.variantId,
        productId: item.variant.productId,
        productSlug: item.variant.product.slug,
        productName: item.variant.product.name,
        variantTitle: item.variant.title,
        imageUrl: item.variant.product.images[0]?.url ?? '/images/catalog/vegetables.svg',
        quantity: item.quantity,
        unitMrp,
        unitPrice,
        lineTotal,
        availableQuantity,
        inStock: availableQuantity >= item.quantity,
      });
    }

    const freeDeliveryThreshold = 199;
    const baseDeliveryFee = itemCount === 0 || subtotal >= freeDeliveryThreshold ? 0 : 25;
    const handlingFee = itemCount === 0 ? 0 : 5;

    let couponDiscount = 0;
    let deliveryFee = baseDeliveryFee;
    let couponMessage: string | null = null;
    let activeCouponCode = cart.couponCode;

    if (activeCouponCode && itemCount > 0) {
      const coupon = await prisma.coupon.findUnique({ where: { code: activeCouponCode } });
      const now = new Date();
      if (!coupon || !coupon.isActive || coupon.startsAt > now || coupon.endsAt < now) {
        couponMessage = 'Applied coupon has expired.';
        activeCouponCode = null;
      } else if (subtotal < Number(coupon.minOrderAmount)) {
        couponMessage = `Add ₹${roundCurrency(Number(coupon.minOrderAmount) - subtotal)} more to apply ${coupon.code}.`;
      } else {
        if (coupon.discountType === DiscountType.FLAT) {
          couponDiscount = Math.min(subtotal, Number(coupon.discountValue));
        } else if (coupon.discountType === DiscountType.PERCENTAGE) {
          const raw = roundCurrency((subtotal * Number(coupon.discountValue)) / 100);
          const cap = coupon.maxDiscountAmount ? Number(coupon.maxDiscountAmount) : raw;
          couponDiscount = Math.min(subtotal, raw, cap);
        } else if (coupon.discountType === DiscountType.FREE_DELIVERY) {
          deliveryFee = 0;
        }
        couponMessage = `Coupon ${coupon.code} applied!`;
      }
    }

    const totalPayable = roundCurrency(
      Math.max(0, subtotal - couponDiscount + deliveryFee + handlingFee)
    );

    return {
      cartId: cart.id,
      itemCount,
      couponCode: activeCouponCode,
      couponMessage,
      groups: Array.from(groupMap.values()),
      pricing: {
        mrpTotal,
        subtotal,
        mrpSavings: roundCurrency(Math.max(0, mrpTotal - subtotal)),
        couponDiscount,
        deliveryFee,
        handlingFee,
        totalPayable,
        freeDeliveryThreshold,
        amountToFreeDelivery: roundCurrency(Math.max(0, freeDeliveryThreshold - subtotal)),
      },
    };
  }

  static async addItem(
    userId: string | null,
    input: { variantId: string; warehouseId: string; quantity: number }
  ) {
    const { cartId } = await CartService.resolveOrCreateCart(userId);
    const variant = await prisma.productVariant.findUnique({
      where: { id: input.variantId },
      include: { product: true },
    });
    if (!variant || !variant.isActive || !variant.product.isActive) {
      throw new NotFoundError('Product variant not available');
    }

    const inventory = await prisma.warehouseInventory.findFirst({
      where: { variantId: input.variantId, warehouseId: input.warehouseId },
    });
    const available = inventory?.availableQuantity ?? 0;

    const existing = await prisma.cartItem.findUnique({
      where: {
        cartId_variantId_warehouseId: {
          cartId,
          variantId: input.variantId,
          warehouseId: input.warehouseId,
        },
      },
    });

    const nextQty = (existing?.quantity ?? 0) + input.quantity;
    if (nextQty > available) {
      throw new BusinessRuleError(
        `Only ${available} unit(s) currently available in this dark store.`,
        'INSUFFICIENT_STOCK'
      );
    }
    if (nextQty > variant.maxOrderQty) {
      throw new BusinessRuleError(
        `Maximum ${variant.maxOrderQty} unit(s) allowed per order for this item.`,
        'MAX_QTY_EXCEEDED'
      );
    }

    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: nextQty },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          cartId,
          variantId: input.variantId,
          warehouseId: input.warehouseId,
          quantity: nextQty,
        },
      });
    }

    return CartService.getHydratedCart(userId);
  }

  static async updateItemQuantity(userId: string | null, itemId: string, quantity: number) {
    const { cartId } = await CartService.resolveOrCreateCart(userId);
    const item = await prisma.cartItem.findFirst({
      where: { id: itemId, cartId },
      include: { variant: true },
    });
    if (!item) {
      throw new NotFoundError('Cart item not found');
    }

    if (quantity <= 0) {
      await prisma.cartItem.delete({ where: { id: item.id } });
      return CartService.getHydratedCart(userId);
    }

    const inventory = await prisma.warehouseInventory.findFirst({
      where: { variantId: item.variantId, warehouseId: item.warehouseId },
    });
    const available = inventory?.availableQuantity ?? 0;
    if (quantity > available) {
      throw new BusinessRuleError(
        `Only ${available} unit(s) currently available in this dark store.`,
        'INSUFFICIENT_STOCK'
      );
    }
    if (quantity > item.variant.maxOrderQty) {
      throw new BusinessRuleError(
        `Maximum ${item.variant.maxOrderQty} unit(s) allowed per order.`,
        'MAX_QTY_EXCEEDED'
      );
    }

    await prisma.cartItem.update({
      where: { id: item.id },
      data: { quantity },
    });

    return CartService.getHydratedCart(userId);
  }

  static async applyCoupon(userId: string | null, code: string | null) {
    const { cartId } = await CartService.resolveOrCreateCart(userId);
    if (!code) {
      await prisma.cart.update({ where: { id: cartId }, data: { couponCode: null } });
      return CartService.getHydratedCart(userId);
    }

    const coupon = await prisma.coupon.findUnique({ where: { code } });
    const now = new Date();
    if (!coupon || !coupon.isActive || coupon.startsAt > now || coupon.endsAt < now) {
      throw new BusinessRuleError('Invalid or expired coupon code.', 'COUPON_INVALID');
    }

    await prisma.cart.update({ where: { id: cartId }, data: { couponCode: coupon.code } });
    return CartService.getHydratedCart(userId);
  }

  static async removeUnserviceableItems(userId: string, addressId: string) {
    const [address, cart] = await Promise.all([
      prisma.userAddress.findUnique({ where: { id: addressId } }),
      prisma.cart.findUnique({
        where: { userId },
        include: { items: { include: { warehouse: true } } },
      }),
    ]);

    if (!address || address.userId !== userId) {
      throw new NotFoundError('Delivery address not found');
    }
    if (!cart || cart.items.length === 0) {
      return { removedCount: 0, cart: await CartService.getHydratedCart(userId) };
    }

    const toDeleteIds = cart.items
      .filter((item) => {
        if (item.warehouse.status !== 'ACTIVE') return true;
        const d = calculateDistanceKm(
          Number(address.latitude),
          Number(address.longitude),
          Number(item.warehouse.latitude),
          Number(item.warehouse.longitude)
        );
        return d > Number(item.warehouse.serviceableRadiusKm);
      })
      .map((item) => item.id);

    if (toDeleteIds.length > 0) {
      await prisma.cartItem.deleteMany({
        where: { id: { in: toDeleteIds }, cartId: cart.id },
      });
    }

    return {
      removedCount: toDeleteIds.length,
      cart: await CartService.getHydratedCart(userId),
    };
  }
}

export async function getUserHasDeliveredProduct(
  userId: string,
  productId: string
): Promise<boolean> {
  const match = await prisma.orderItem.findFirst({
    where: {
      variant: { productId },
      parentOrder: { userId, status: OrderStatus.DELIVERED },
    },
    select: { id: true },
  });
  return Boolean(match);
}
