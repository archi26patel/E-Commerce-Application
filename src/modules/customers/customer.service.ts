import { prisma } from '@/lib/prisma';
import { ForbiddenError, NotFoundError } from '@/lib/errors';
import type { z } from 'zod';
import type { addressInputSchema, updateProfileSchema } from '@/schemas/storefront';

export class CustomerService {
  static async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        _count: {
          select: {
            addresses: true,
            orders: true,
            reviews: true,
          },
        },
      },
    });
    if (!user) throw new NotFoundError('User profile not found');

    return {
      id: user.id,
      email: user.email,
      phone: user.phone,
      isPhoneVerified: user.isPhoneVerified,
      fullName: user.profile?.fullName ?? 'QUICKORA Customer',
      avatarUrl: user.profile?.avatarUrl ?? null,
      gender: user.profile?.gender ?? null,
      counts: user._count,
    };
  }

  static async updateProfile(userId: string, input: z.infer<typeof updateProfileSchema>) {
    const normalizedEmail = input.email ? input.email.toLowerCase() : null;
    await prisma.$transaction(async (tx) => {
      if (normalizedEmail !== null) {
        await tx.user.update({
          where: { id: userId },
          data: { email: normalizedEmail || null },
        });
      }
      await tx.userProfile.upsert({
        where: { userId },
        update: {
          fullName: input.fullName,
          gender: input.gender || null,
        },
        create: {
          userId,
          fullName: input.fullName,
          gender: input.gender || null,
        },
      });
    });
    return CustomerService.getProfile(userId);
  }

  static async listAddresses(userId: string) {
    const rows = await prisma.userAddress.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
    return rows.map((a) => ({
      ...a,
      latitude: Number(a.latitude),
      longitude: Number(a.longitude),
    }));
  }

  static async createAddress(userId: string, input: z.infer<typeof addressInputSchema>) {
    const created = await prisma.$transaction(async (tx) => {
      const existingCount = await tx.userAddress.count({ where: { userId } });
      const makeDefault = input.isDefault || existingCount === 0;
      if (makeDefault) {
        await tx.userAddress.updateMany({ where: { userId }, data: { isDefault: false } });
      }
      return tx.userAddress.create({
        data: {
          userId,
          label: input.label,
          recipientName: input.recipientName,
          phone: input.phone,
          line1: input.line1,
          line2: input.line2 || null,
          landmark: input.landmark || null,
          city: input.city,
          state: input.state,
          stateCode: input.stateCode,
          pincode: input.pincode,
          latitude: input.latitude,
          longitude: input.longitude,
          isDefault: makeDefault,
        },
      });
    });

    return {
      ...created,
      latitude: Number(created.latitude),
      longitude: Number(created.longitude),
    };
  }

  static async updateAddress(
    userId: string,
    addressId: string,
    input: Partial<z.infer<typeof addressInputSchema>>
  ) {
    const existing = await prisma.userAddress.findUnique({ where: { id: addressId } });
    if (!existing) throw new NotFoundError('Address not found');
    if (existing.userId !== userId) throw new ForbiddenError('Not authorized to edit this address');

    const updated = await prisma.$transaction(async (tx) => {
      if (input.isDefault) {
        await tx.userAddress.updateMany({ where: { userId }, data: { isDefault: false } });
      }
      return tx.userAddress.update({
        where: { id: addressId },
        data: {
          ...(input.label !== undefined ? { label: input.label } : {}),
          ...(input.recipientName !== undefined ? { recipientName: input.recipientName } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.line1 !== undefined ? { line1: input.line1 } : {}),
          ...(input.line2 !== undefined ? { line2: input.line2 || null } : {}),
          ...(input.landmark !== undefined ? { landmark: input.landmark || null } : {}),
          ...(input.city !== undefined ? { city: input.city } : {}),
          ...(input.state !== undefined ? { state: input.state } : {}),
          ...(input.stateCode !== undefined ? { stateCode: input.stateCode } : {}),
          ...(input.pincode !== undefined ? { pincode: input.pincode } : {}),
          ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
          ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
          ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
        },
      });
    });

    return {
      ...updated,
      latitude: Number(updated.latitude),
      longitude: Number(updated.longitude),
    };
  }

  static async deleteAddress(userId: string, addressId: string) {
    const existing = await prisma.userAddress.findUnique({ where: { id: addressId } });
    if (!existing) throw new NotFoundError('Address not found');
    if (existing.userId !== userId)
      throw new ForbiddenError('Not authorized to delete this address');
    await prisma.userAddress.delete({ where: { id: addressId } });
    return { deleted: true };
  }

  static async getWishlist(userId: string, warehouseIds: string[]) {
    let wishlist = await prisma.wishlist.findUnique({
      where: { userId },
      include: {
        items: {
          orderBy: { createdAt: 'desc' },
          include: {
            variant: {
              include: {
                product: {
                  include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
                },
                inventories: {
                  where:
                    warehouseIds.length > 0
                      ? { warehouseId: { in: warehouseIds } }
                      : { warehouseId: '00000000-0000-0000-0000-000000000000' },
                  orderBy: { availableQuantity: 'desc' },
                },
              },
            },
          },
        },
      },
    });

    if (!wishlist) {
      wishlist = await prisma.wishlist.create({
        data: { userId },
        include: {
          items: {
            include: {
              variant: {
                include: {
                  product: { include: { images: true } },
                  inventories: true,
                },
              },
            },
          },
        },
      });
    }

    return wishlist.items.map((wi) => {
      const stock = wi.variant.inventories.find((i) => i.availableQuantity > 0);
      return {
        id: wi.id,
        variantId: wi.variantId,
        productSlug: wi.variant.product.slug,
        productName: wi.variant.product.name,
        variantTitle: wi.variant.title,
        imageUrl: wi.variant.product.images[0]?.url ?? '/images/catalog/vegetables.svg',
        mrp: Number(wi.variant.mrp),
        sellingPrice: Number(wi.variant.sellingPrice),
        inStock: Boolean(stock),
        availableQuantity: stock?.availableQuantity ?? 0,
        warehouseId: stock?.warehouseId ?? null,
      };
    });
  }

  static async toggleWishlistItem(userId: string, variantId: string) {
    let wishlist = await prisma.wishlist.findUnique({ where: { userId } });
    if (!wishlist) {
      wishlist = await prisma.wishlist.create({ data: { userId } });
    }

    const existing = await prisma.wishlistItem.findUnique({
      where: { wishlistId_variantId: { wishlistId: wishlist.id, variantId } },
    });

    if (existing) {
      await prisma.wishlistItem.delete({ where: { id: existing.id } });
      return { wishlisted: false, variantId };
    }

    const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!variant) throw new NotFoundError('Product variant not found');

    await prisma.wishlistItem.create({
      data: { wishlistId: wishlist.id, variantId },
    });
    return { wishlisted: true, variantId };
  }
}
