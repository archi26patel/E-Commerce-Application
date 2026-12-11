import { ApprovalStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { BusinessRuleError, ConflictError, NotFoundError } from '@/lib/errors';
import { AuditService } from '@/modules/audit/audit.service';

export class AdminCatalogService {
  static async listProducts(filters?: {
    approvalStatus?: string;
    categoryId?: string;
    sellerId?: string;
    query?: string;
  }) {
    const products = await prisma.product.findMany({
      where: {
        ...(filters?.approvalStatus
          ? { approvalStatus: filters.approvalStatus as ApprovalStatus }
          : {}),
        ...(filters?.categoryId ? { categoryId: filters.categoryId } : {}),
        ...(filters?.sellerId ? { sellerId: filters.sellerId } : {}),
        ...(filters?.query
          ? {
              OR: [
                { name: { contains: filters.query, mode: 'insensitive' } },
                { slug: { contains: filters.query, mode: 'insensitive' } },
                { hsnCode: { contains: filters.query } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }],
      include: {
        seller: { select: { id: true, sellerCode: true, storeName: true } },
        category: { select: { id: true, name: true, slug: true } },
        brand: { select: { id: true, name: true } },
        images: { orderBy: { sortOrder: 'asc' }, take: 1 },
        variants: {
          orderBy: { isDefault: 'desc' },
          select: { id: true, sku: true, title: true, mrp: true, sellingPrice: true },
        },
        approvalHistory: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
    });

    return products.map((p) => ({
      ...p,
      gstRate: Number(p.gstRate),
      ratingAvg: Number(p.ratingAvg),
      variants: p.variants.map((v) => ({
        ...v,
        mrp: Number(v.mrp),
        sellingPrice: Number(v.sellingPrice),
      })),
      createdAt: p.createdAt.toISOString(),
    }));
  }

  static async reviewProduct(
    productId: string,
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: { decision: 'APPROVED' | 'REJECTED'; remarks: string }
  ) {
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      throw new NotFoundError('Product not found');
    }

    const beforeStatus = product.approvalStatus;
    const nextStatus =
      input.decision === 'APPROVED' ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED;

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.product.update({
        where: { id: productId },
        data: { approvalStatus: nextStatus },
      });

      await tx.productApprovalHistory.create({
        data: {
          productId,
          fromStatus: beforeStatus,
          toStatus: nextStatus,
          remarks: input.remarks,
          reviewedBy: actor.id,
        },
      });

      return next;
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: input.decision === 'APPROVED' ? 'PRODUCT_APPROVED' : 'PRODUCT_REJECTED',
      resourceType: 'product',
      resourceId: productId,
      beforeState: { approvalStatus: beforeStatus },
      afterState: { approvalStatus: nextStatus, remarks: input.remarks },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return updated;
  }

  static async listCategories() {
    const categories = await prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        parent: { select: { id: true, name: true } },
        _count: { select: { products: true, children: true } },
      },
    });
    return categories.map((c) => ({
      ...c,
      defaultGstRate: Number(c.defaultGstRate),
      defaultCommissionPct: Number(c.defaultCommissionPct),
    }));
  }

  static async createCategory(
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: {
      name: string;
      slug: string;
      parentId?: string | null;
      imageUrl?: string | null;
      defaultHsn: string;
      defaultGstRate: number;
      defaultCommissionPct: number;
      sortOrder: number;
      isActive: boolean;
    }
  ) {
    const existing = await prisma.category.findUnique({ where: { slug: input.slug } });
    if (existing) {
      throw new ConflictError(`Category slug "${input.slug}" already exists`);
    }

    const created = await prisma.category.create({
      data: {
        name: input.name,
        slug: input.slug,
        parentId: input.parentId ?? null,
        imageUrl: input.imageUrl || null,
        defaultHsn: input.defaultHsn,
        defaultGstRate: input.defaultGstRate,
        defaultCommissionPct: input.defaultCommissionPct,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
      },
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'CATEGORY_CREATED',
      resourceType: 'category',
      resourceId: created.id,
      afterState: { name: created.name, slug: created.slug },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return created;
  }

  static async updateCategory(
    categoryId: string,
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: Partial<{
      name: string;
      slug: string;
      parentId: string | null;
      imageUrl: string | null;
      defaultHsn: string;
      defaultGstRate: number;
      defaultCommissionPct: number;
      sortOrder: number;
      isActive: boolean;
    }>
  ) {
    const existing = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!existing) {
      throw new NotFoundError('Category not found');
    }
    if (input.parentId === categoryId) {
      throw new BusinessRuleError('Category cannot be its own parent');
    }

    const updated = await prisma.category.update({
      where: { id: categoryId },
      data: input,
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'CATEGORY_UPDATED',
      resourceType: 'category',
      resourceId: categoryId,
      beforeState: { name: existing.name, isActive: existing.isActive },
      afterState: { name: updated.name, isActive: updated.isActive },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return updated;
  }

  static async deleteCategory(
    categoryId: string,
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null }
  ) {
    const existing = await prisma.category.findUnique({
      where: { id: categoryId },
      include: { _count: { select: { products: true, children: true } } },
    });
    if (!existing) {
      throw new NotFoundError('Category not found');
    }
    if (existing._count.products > 0) {
      throw new BusinessRuleError(
        `Cannot delete category with ${existing._count.products} linked products. Deactivate it instead.`
      );
    }
    if (existing._count.children > 0) {
      throw new BusinessRuleError('Reassign child categories before deleting parent category');
    }

    await prisma.category.delete({ where: { id: categoryId } });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'CATEGORY_DELETED',
      resourceType: 'category',
      resourceId: categoryId,
      beforeState: { name: existing.name, slug: existing.slug },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return { deleted: true };
  }

  static async listBrands() {
    return prisma.brand.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { products: true } } },
    });
  }

  static async createBrand(
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: {
      name: string;
      slug: string;
      logoUrl?: string | null;
      isVerified: boolean;
      isActive: boolean;
    }
  ) {
    const existing = await prisma.brand.findUnique({ where: { slug: input.slug } });
    if (existing) {
      throw new ConflictError(`Brand slug "${input.slug}" already exists`);
    }

    const created = await prisma.brand.create({
      data: {
        name: input.name,
        slug: input.slug,
        logoUrl: input.logoUrl || null,
        isVerified: input.isVerified,
        isActive: input.isActive,
      },
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'BRAND_CREATED',
      resourceType: 'brand',
      resourceId: created.id,
      afterState: { name: created.name, slug: created.slug },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return created;
  }

  static async updateBrand(
    brandId: string,
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: Partial<{
      name: string;
      slug: string;
      logoUrl: string | null;
      isVerified: boolean;
      isActive: boolean;
    }>
  ) {
    const existing = await prisma.brand.findUnique({ where: { id: brandId } });
    if (!existing) {
      throw new NotFoundError('Brand not found');
    }
    const updated = await prisma.brand.update({
      where: { id: brandId },
      data: input,
    });
    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'BRAND_UPDATED',
      resourceType: 'brand',
      resourceId: brandId,
      beforeState: { name: existing.name, isActive: existing.isActive },
      afterState: { name: updated.name, isActive: updated.isActive },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });
    return updated;
  }

  static async deleteBrand(
    brandId: string,
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null }
  ) {
    const existing = await prisma.brand.findUnique({
      where: { id: brandId },
      include: { _count: { select: { products: true } } },
    });
    if (!existing) {
      throw new NotFoundError('Brand not found');
    }
    if (existing._count.products > 0) {
      throw new BusinessRuleError(
        `Cannot delete brand with ${existing._count.products} linked products. Mark inactive instead.`
      );
    }
    await prisma.brand.delete({ where: { id: brandId } });
    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'BRAND_DELETED',
      resourceType: 'brand',
      resourceId: brandId,
      beforeState: { name: existing.name },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });
    return { deleted: true };
  }
}
