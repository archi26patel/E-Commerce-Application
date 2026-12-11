import { ApprovalStatus, Prisma, SellerStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { calculateDiscountPercent } from '@/utils/format';

export interface CatalogQueryParams {
  warehouseIds: string[];
  etaMinutes?: number | null;
  q?: string;
  categorySlug?: string;
  brandSlug?: string;
  minPrice?: number;
  maxPrice?: number;
  minDiscount?: number;
  isVeg?: boolean;
  inStockOnly?: boolean;
  featured?: boolean;
  bestSeller?: boolean;
  sort?: 'relevance' | 'price_asc' | 'price_desc' | 'discount' | 'rating';
  page?: number;
  limit?: number;
}

export interface ProductCardDTO {
  id: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  category: { id: string; name: string; slug: string };
  brand: { id: string; name: string; slug: string } | null;
  sellerName: string;
  imageUrl: string;
  isVeg: boolean | null;
  ratingAvg: number;
  reviewCount: number;
  defaultVariant: {
    id: string;
    sku: string;
    title: string;
    mrp: number;
    sellingPrice: number;
    discountPercent: number;
    availableQuantity: number;
    warehouseId: string | null;
    inStock: boolean;
    maxOrderQty: number;
  };
  etaMinutes: number | null;
}

export class CatalogService {
  static async listCategories() {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: {
          select: {
            products: {
              where: { approvalStatus: ApprovalStatus.APPROVED, isActive: true },
            },
          },
        },
      },
    });
    return categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      imageUrl: c.imageUrl,
      productCount: c._count.products,
    }));
  }

  static async listBrands() {
    const brands = await prisma.brand.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            products: {
              where: { approvalStatus: ApprovalStatus.APPROVED, isActive: true },
            },
          },
        },
      },
    });
    return brands.map((b) => ({
      id: b.id,
      name: b.name,
      slug: b.slug,
      logoUrl: b.logoUrl,
      isVerified: b.isVerified,
      productCount: b._count.products,
    }));
  }

  static async getHomepageData(warehouseIds: string[], etaMinutes: number | null) {
    const [campaigns, categories, allProducts, coupons] = await Promise.all([
      prisma.promotionalCampaign.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      }),
      CatalogService.listCategories(),
      CatalogService.listProducts({
        warehouseIds,
        etaMinutes,
        inStockOnly: false,
        limit: 40,
      }),
      prisma.coupon.findMany({
        where: {
          isActive: true,
          startsAt: { lte: new Date() },
          endsAt: { gte: new Date() },
        },
        orderBy: { discountValue: 'desc' },
        take: 6,
      }),
    ]);

    const inStockProducts = allProducts.items.filter((p) => p.defaultVariant.inStock);
    const popular = inStockProducts.slice(0, 8);
    const bestSellers = inStockProducts
      .filter((p) => p.defaultVariant.discountPercent >= 10)
      .slice(0, 8);
    const recommended = [...inStockProducts].sort((a, b) => b.ratingAvg - a.ratingAvg).slice(0, 8);
    const specialOffers = inStockProducts
      .filter((p) => p.defaultVariant.discountPercent > 0)
      .sort((a, b) => b.defaultVariant.discountPercent - a.defaultVariant.discountPercent)
      .slice(0, 8);

    return {
      campaigns,
      categories,
      popular,
      bestSellers,
      recommended,
      specialOffers,
      coupons: coupons.map((c) => ({
        id: c.id,
        code: c.code,
        title: c.title,
        description: c.description,
        discountType: c.discountType,
        discountValue: Number(c.discountValue),
        minOrderAmount: Number(c.minOrderAmount),
      })),
    };
  }

  static async listProducts(params: CatalogQueryParams) {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(48, Math.max(1, params.limit ?? 20));

    const where: Prisma.ProductWhereInput = {
      approvalStatus: ApprovalStatus.APPROVED,
      isActive: true,
      seller: { status: SellerStatus.ACTIVE },
      ...(params.categorySlug ? { category: { slug: params.categorySlug } } : {}),
      ...(params.brandSlug ? { brand: { slug: params.brandSlug } } : {}),
      ...(params.isVeg !== undefined ? { isVeg: params.isVeg } : {}),
      ...(params.featured ? { isFeatured: true } : {}),
      ...(params.bestSeller ? { isBestSeller: true } : {}),
      ...(params.q
        ? {
            OR: [
              { name: { contains: params.q, mode: 'insensitive' } },
              { shortDescription: { contains: params.q, mode: 'insensitive' } },
              { brand: { name: { contains: params.q, mode: 'insensitive' } } },
              { category: { name: { contains: params.q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const products = await prisma.product.findMany({
      where,
      include: {
        category: true,
        brand: true,
        seller: { select: { storeName: true } },
        images: { orderBy: { sortOrder: 'asc' }, take: 1 },
        variants: {
          where: { isActive: true },
          orderBy: [{ isDefault: 'desc' }, { sellingPrice: 'asc' }],
          include: {
            inventories: {
              where:
                params.warehouseIds.length > 0
                  ? { warehouseId: { in: params.warehouseIds } }
                  : { warehouseId: '00000000-0000-0000-0000-000000000000' },
              orderBy: { availableQuantity: 'desc' },
            },
          },
        },
      },
    });

    const mapped: ProductCardDTO[] = [];

    for (const prod of products) {
      const defaultVar = prod.variants[0];
      if (!defaultVar) continue;

      const bestStock = defaultVar.inventories.find((inv) => inv.availableQuantity > 0);
      const availableQuantity = bestStock?.availableQuantity ?? 0;
      const warehouseId = bestStock?.warehouseId ?? null;

      const mrp = Number(defaultVar.mrp);
      const sellingPrice = Number(defaultVar.sellingPrice);
      const discountPercent = calculateDiscountPercent(mrp, sellingPrice);

      if (params.inStockOnly && availableQuantity <= 0) continue;
      if (params.minPrice !== undefined && sellingPrice < params.minPrice) continue;
      if (params.maxPrice !== undefined && sellingPrice > params.maxPrice) continue;
      if (params.minDiscount !== undefined && discountPercent < params.minDiscount) continue;

      mapped.push({
        id: prod.id,
        slug: prod.slug,
        name: prod.name,
        shortDescription: prod.shortDescription,
        category: { id: prod.category.id, name: prod.category.name, slug: prod.category.slug },
        brand: prod.brand
          ? { id: prod.brand.id, name: prod.brand.name, slug: prod.brand.slug }
          : null,
        sellerName: prod.seller.storeName,
        imageUrl: prod.images[0]?.url ?? '/images/catalog/vegetables.svg',
        isVeg: prod.isVeg,
        ratingAvg: Number(prod.ratingAvg),
        reviewCount: prod.reviewCount,
        defaultVariant: {
          id: defaultVar.id,
          sku: defaultVar.sku,
          title: defaultVar.title,
          mrp,
          sellingPrice,
          discountPercent,
          availableQuantity,
          warehouseId,
          inStock: availableQuantity > 0,
          maxOrderQty: defaultVar.maxOrderQty,
        },
        etaMinutes: params.etaMinutes ?? null,
      });
    }

    // Sort cleanly
    switch (params.sort) {
      case 'price_asc':
        mapped.sort((a, b) => a.defaultVariant.sellingPrice - b.defaultVariant.sellingPrice);
        break;
      case 'price_desc':
        mapped.sort((a, b) => b.defaultVariant.sellingPrice - a.defaultVariant.sellingPrice);
        break;
      case 'discount':
        mapped.sort((a, b) => b.defaultVariant.discountPercent - a.defaultVariant.discountPercent);
        break;
      case 'rating':
        mapped.sort((a, b) => b.ratingAvg - a.ratingAvg);
        break;
      default:
        mapped.sort((a, b) => Number(b.defaultVariant.inStock) - Number(a.defaultVariant.inStock));
    }

    const total = mapped.length;
    const items = mapped.slice((page - 1) * limit, page * limit);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  static async getSearchSuggestions(q: string, warehouseIds: string[]) {
    const trimmed = q.trim();
    if (!trimmed) {
      return { products: [], categories: [], brands: [] };
    }

    const [categories, brands, catalog] = await Promise.all([
      prisma.category.findMany({
        where: { isActive: true, name: { contains: trimmed, mode: 'insensitive' } },
        take: 4,
        select: { id: true, name: true, slug: true },
      }),
      prisma.brand.findMany({
        where: { isActive: true, name: { contains: trimmed, mode: 'insensitive' } },
        take: 4,
        select: { id: true, name: true, slug: true },
      }),
      CatalogService.listProducts({
        warehouseIds,
        q: trimmed,
        limit: 6,
      }),
    ]);

    return {
      categories,
      brands,
      products: catalog.items,
    };
  }

  static async getProductBySlug(slug: string, warehouseIds: string[], etaMinutes: number | null) {
    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        category: true,
        brand: true,
        seller: { select: { id: true, storeName: true, stateCode: true, status: true } },
        images: { orderBy: { sortOrder: 'asc' } },
        attributes: true,
        variants: {
          where: { isActive: true },
          orderBy: [{ isDefault: 'desc' }, { sellingPrice: 'asc' }],
          include: {
            inventories: {
              where:
                warehouseIds.length > 0
                  ? { warehouseId: { in: warehouseIds } }
                  : { warehouseId: '00000000-0000-0000-0000-000000000000' },
              orderBy: { availableQuantity: 'desc' },
            },
          },
        },
        reviews: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: {
            user: {
              include: {
                profile: { select: { fullName: true } },
              },
            },
          },
        },
      },
    });

    if (
      !product ||
      product.approvalStatus !== ApprovalStatus.APPROVED ||
      !product.isActive ||
      product.seller.status !== SellerStatus.ACTIVE
    ) {
      return null;
    }

    return {
      id: product.id,
      slug: product.slug,
      name: product.name,
      shortDescription: product.shortDescription,
      description: product.description,
      hsnCode: product.hsnCode,
      gstRate: Number(product.gstRate),
      isPerishable: product.isPerishable,
      isVeg: product.isVeg,
      ratingAvg: Number(product.ratingAvg),
      reviewCount: product.reviewCount,
      etaMinutes,
      category: {
        id: product.category.id,
        name: product.category.name,
        slug: product.category.slug,
      },
      brand: product.brand
        ? { id: product.brand.id, name: product.brand.name, slug: product.brand.slug }
        : null,
      seller: { id: product.seller.id, storeName: product.seller.storeName },
      images: product.images.map((img) => ({
        id: img.id,
        url: img.url,
        altText: img.altText ?? product.name,
      })),
      attributes: product.attributes.map((a) => ({ key: a.attrKey, value: a.attrValue })),
      variants: product.variants.map((v) => {
        const bestStock = v.inventories.find((inv) => inv.availableQuantity > 0);
        const mrp = Number(v.mrp);
        const sellingPrice = Number(v.sellingPrice);
        return {
          id: v.id,
          sku: v.sku,
          title: v.title,
          unitValue: Number(v.unitValue),
          unitMeasure: v.unitMeasure,
          mrp,
          sellingPrice,
          discountPercent: calculateDiscountPercent(mrp, sellingPrice),
          maxOrderQty: v.maxOrderQty,
          availableQuantity: bestStock?.availableQuantity ?? 0,
          warehouseId: bestStock?.warehouseId ?? null,
          inStock: (bestStock?.availableQuantity ?? 0) > 0,
        };
      }),
      reviews: product.reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        title: r.title,
        comment: r.comment,
        isVerifiedPurchase: r.isVerifiedPurchase,
        authorName: r.user.profile?.fullName ?? 'Verified Customer',
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }
}
