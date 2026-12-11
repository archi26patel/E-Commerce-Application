import {
  ApprovalStatus,
  KycStatus,
  OrderStatus,
  Prisma,
  SellerStatus,
  UserStatus,
} from '@prisma/client';
import type { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/crypto/password';
import { encryptSensitiveText } from '@/lib/crypto/tokens';
import { BusinessRuleError, ConflictError, ForbiddenError, NotFoundError } from '@/lib/errors';
import { AuditService } from '@/modules/audit/audit.service';
import { SessionService, type RequestMeta } from '@/modules/auth/session.service';
import { maskBankAccount, maskPan, roundCurrency } from '@/utils/format';
import type {
  sellerBusinessProfileSchema,
  sellerOrderProcessSchema,
  sellerProductCreateSchema,
  sellerProductUpdateSchema,
  sellerRegisterSchema,
  sellerStockUpdateSchema,
  submitSellerKycSchema,
} from '@/schemas/seller';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '')
    .slice(0, 120);
}

export class SellerService {
  static async requireSellerForUser(userId: string) {
    const seller = await prisma.seller.findUnique({
      where: { userId },
      include: {
        businessProfile: true,
        bankAccounts: { where: { isPrimary: true }, take: 1 },
        kycDocuments: { orderBy: { docType: 'asc' } },
      },
    });
    if (!seller) {
      throw new ForbiddenError('No seller merchant profile linked to this account');
    }
    return seller;
  }

  static async registerSeller(input: z.infer<typeof sellerRegisterSchema>, meta?: RequestMeta) {
    const emailLower = input.email.toLowerCase();
    const existing = await prisma.user.findFirst({
      where: { OR: [{ phone: input.phone }, { email: emailLower }] },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictError('An account with this mobile number or email already exists.');
    }

    const sellerRole = await prisma.role.findUnique({ where: { code: 'SELLER' } });
    if (!sellerRole) {
      throw new BusinessRuleError('SELLER role is not initialized.');
    }

    const passwordHash = await hashPassword(input.password);
    const sellerCode = `SEL-${Date.now().toString(36).toUpperCase()}`;

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          phone: input.phone,
          email: emailLower,
          passwordHash,
          isPhoneVerified: true,
          status: UserStatus.ACTIVE,
          profile: { create: { fullName: input.fullName } },
          userRoles: { create: { roleId: sellerRole.id } },
        },
      });

      const seller = await tx.seller.create({
        data: {
          userId: user.id,
          sellerCode,
          storeName: input.storeName,
          status: SellerStatus.ONBOARDING,
          kycStatus: KycStatus.PENDING,
          statusHistory: {
            create: {
              toStatus: SellerStatus.ONBOARDING,
              reason: 'Seller registered account',
              changedBy: user.id,
            },
          },
        },
      });

      return { user, seller };
    });

    const { rawToken, expiresAt } = await SessionService.createSession(
      created.user.id,
      'SELLER',
      meta
    );
    await SessionService.setSessionCookie(rawToken, expiresAt);

    await AuditService.log({
      actorId: created.user.id,
      actorRole: 'SELLER',
      action: 'SELLER_REGISTERED',
      resourceType: 'seller',
      resourceId: created.seller.id,
      afterState: { sellerCode, storeName: input.storeName },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return {
      seller: {
        id: created.seller.id,
        sellerCode: created.seller.sellerCode,
        storeName: created.seller.storeName,
        status: created.seller.status,
        kycStatus: created.seller.kycStatus,
      },
    };
  }

  static async getMyProfile(userId: string) {
    const seller = await SellerService.requireSellerForUser(userId);
    const bank = seller.bankAccounts[0] ?? null;
    return {
      id: seller.id,
      sellerCode: seller.sellerCode,
      storeName: seller.storeName,
      gstin: seller.gstin,
      stateCode: seller.stateCode,
      status: seller.status,
      kycStatus: seller.kycStatus,
      ratingAvg: Number(seller.ratingAvg),
      businessProfile: seller.businessProfile
        ? {
            legalName: seller.businessProfile.legalName,
            tradeName: seller.businessProfile.tradeName,
            businessType: seller.businessProfile.businessType,
            gstin: seller.businessProfile.gstin,
            panMasked: seller.businessProfile.panMasked,
            fssaiNumber: seller.businessProfile.fssaiNumber,
            pickupAddress: seller.businessProfile.pickupAddress,
            stateCode: seller.businessProfile.stateCode,
            pincode: seller.businessProfile.pincode,
            supportEmail: seller.businessProfile.supportEmail,
            supportPhone: seller.businessProfile.supportPhone,
          }
        : null,
      bankAccount: bank
        ? {
            accountHolderName: bank.accountHolderName,
            accountNumberMasked: bank.accountNumberMasked,
            ifscCode: bank.ifscCode,
            bankName: bank.bankName,
            isVerified: bank.isVerified,
          }
        : null,
      kycDocuments: seller.kycDocuments,
    };
  }

  static async upsertBusinessAndBank(
    userId: string,
    input: z.infer<typeof sellerBusinessProfileSchema>,
    meta?: RequestMeta
  ) {
    const seller = await SellerService.requireSellerForUser(userId);
    const panMasked = maskPan(input.pan);
    const panEncrypted = encryptSensitiveText(input.pan.toUpperCase());
    const acctMasked = maskBankAccount(input.bankAccountNumber);
    const acctEncrypted = encryptSensitiveText(input.bankAccountNumber);

    await prisma.$transaction(async (tx) => {
      await tx.seller.update({
        where: { id: seller.id },
        data: {
          storeName: input.tradeName,
          gstin: input.gstin || null,
          stateCode: input.stateCode,
        },
      });

      await tx.sellerBusinessProfile.upsert({
        where: { sellerId: seller.id },
        update: {
          legalName: input.legalName,
          tradeName: input.tradeName,
          businessType: input.businessType,
          gstin: input.gstin || null,
          panMasked,
          panEncrypted,
          fssaiNumber: input.fssaiNumber || null,
          pickupAddress: input.pickupAddress,
          stateCode: input.stateCode,
          pincode: input.pincode,
          supportEmail: input.supportEmail || null,
          supportPhone: input.supportPhone || null,
        },
        create: {
          sellerId: seller.id,
          legalName: input.legalName,
          tradeName: input.tradeName,
          businessType: input.businessType,
          gstin: input.gstin || null,
          panMasked,
          panEncrypted,
          fssaiNumber: input.fssaiNumber || null,
          pickupAddress: input.pickupAddress,
          stateCode: input.stateCode,
          pincode: input.pincode,
          supportEmail: input.supportEmail || null,
          supportPhone: input.supportPhone || null,
        },
      });

      await tx.sellerBankAccount.updateMany({
        where: { sellerId: seller.id, isPrimary: true },
        data: { isPrimary: false },
      });

      await tx.sellerBankAccount.create({
        data: {
          sellerId: seller.id,
          accountHolderName: input.bankAccountHolderName,
          accountNumberMasked: acctMasked,
          accountNumberEncrypted: acctEncrypted,
          ifscCode: input.ifscCode.toUpperCase(),
          bankName: input.bankName,
          isPrimary: true,
        },
      });
    });

    await AuditService.log({
      actorId: userId,
      actorRole: 'SELLER',
      action: 'SELLER_BUSINESS_PROFILE_UPDATED',
      resourceType: 'seller',
      resourceId: seller.id,
      afterState: { tradeName: input.tradeName, panMasked, bankAccountMasked: acctMasked },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return SellerService.getMyProfile(userId);
  }

  static async submitKycDocuments(
    userId: string,
    input: z.infer<typeof submitSellerKycSchema>,
    meta?: RequestMeta
  ) {
    const seller = await SellerService.requireSellerForUser(userId);
    if (seller.status === SellerStatus.SUSPENDED) {
      throw new ForbiddenError('Suspended sellers cannot submit KYC documents.');
    }

    await prisma.$transaction(async (tx) => {
      for (const doc of input.documents) {
        await tx.sellerKycDocument.upsert({
          where: { sellerId_docType: { sellerId: seller.id, docType: doc.docType } },
          update: {
            fileKey: doc.fileKey,
            fileName: doc.fileName,
            mimeType: doc.mimeType,
            status: KycStatus.SUBMITTED,
            rejectionReason: null,
          },
          create: {
            sellerId: seller.id,
            docType: doc.docType,
            fileKey: doc.fileKey,
            fileName: doc.fileName,
            mimeType: doc.mimeType,
            status: KycStatus.SUBMITTED,
          },
        });
      }

      const prevStatus = seller.status;
      await tx.seller.update({
        where: { id: seller.id },
        data: {
          status: SellerStatus.KYC_SUBMITTED,
          kycStatus: KycStatus.SUBMITTED,
        },
      });

      await tx.sellerStatusHistory.create({
        data: {
          sellerId: seller.id,
          fromStatus: prevStatus,
          toStatus: SellerStatus.KYC_SUBMITTED,
          reason: `Submitted ${input.documents.length} KYC document(s)`,
          changedBy: userId,
        },
      });
    });

    await AuditService.log({
      actorId: userId,
      actorRole: 'SELLER',
      action: 'SELLER_KYC_SUBMITTED',
      resourceType: 'seller',
      resourceId: seller.id,
      afterState: { docTypes: input.documents.map((d) => d.docType) },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return SellerService.getMyProfile(userId);
  }

  static async getDashboardStats(userId: string) {
    const seller = await SellerService.requireSellerForUser(userId);

    const [productCount, approvedProducts, inventoryAgg, orders, commissionsAgg, recentOrders] =
      await Promise.all([
        prisma.product.count({ where: { sellerId: seller.id } }),
        prisma.product.count({
          where: { sellerId: seller.id, approvalStatus: ApprovalStatus.APPROVED, isActive: true },
        }),
        prisma.warehouseInventory.aggregate({
          where: { sellerId: seller.id },
          _sum: { availableQuantity: true, reservedQuantity: true },
        }),
        prisma.fulfillmentOrder.findMany({
          where: { sellerId: seller.id },
          select: { id: true, status: true, totalAmount: true },
        }),
        prisma.sellerCommission.aggregate({
          where: { sellerId: seller.id },
          _sum: { grossAmount: true, commissionAmount: true, netSellerPayable: true },
        }),
        prisma.fulfillmentOrder.findMany({
          where: { sellerId: seller.id },
          orderBy: { createdAt: 'desc' },
          take: 5,
          include: {
            warehouse: { select: { name: true } },
            items: { select: { id: true } },
          },
        }),
      ]);

    const grossSales = orders
      .filter((o) => o.status !== OrderStatus.CANCELLED && o.status !== OrderStatus.PAYMENT_FAILED)
      .reduce((acc, o) => roundCurrency(acc + Number(o.totalAmount)), 0);

    const pendingOrders = orders.filter(
      (o) =>
        o.status === OrderStatus.PLACED ||
        o.status === OrderStatus.CONFIRMED ||
        o.status === OrderStatus.PROCESSING
    ).length;

    return {
      seller: {
        id: seller.id,
        sellerCode: seller.sellerCode,
        storeName: seller.storeName,
        status: seller.status,
        kycStatus: seller.kycStatus,
      },
      kpis: {
        grossSales,
        totalOrders: orders.length,
        pendingOrders,
        productCount,
        approvedProducts,
        availableUnits: inventoryAgg._sum.availableQuantity ?? 0,
        reservedUnits: inventoryAgg._sum.reservedQuantity ?? 0,
        netPayableTotal: Number(commissionsAgg._sum.netSellerPayable ?? 0),
      },
      recentOrders: recentOrders.map((o) => ({
        id: o.id,
        childOrderNumber: o.childOrderNumber,
        warehouseName: o.warehouse.name,
        status: o.status,
        itemCount: o.items.length,
        totalAmount: Number(o.totalAmount),
        createdAt: o.createdAt.toISOString(),
      })),
    };
  }

  static async listMyProducts(userId: string) {
    const seller = await SellerService.requireSellerForUser(userId);
    const products = await prisma.product.findMany({
      where: { sellerId: seller.id },
      orderBy: { createdAt: 'desc' },
      include: {
        category: { select: { id: true, name: true } },
        brand: { select: { id: true, name: true } },
        images: { orderBy: { sortOrder: 'asc' }, take: 1 },
        variants: {
          include: {
            inventories: { where: { sellerId: seller.id } },
          },
        },
      },
    });

    return products.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      categoryName: p.category.name,
      brandName: p.brand?.name ?? null,
      hsnCode: p.hsnCode,
      gstRate: Number(p.gstRate),
      approvalStatus: p.approvalStatus,
      isActive: p.isActive,
      imageUrl: p.images[0]?.url ?? '/images/catalog/vegetables.svg',
      variants: p.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        title: v.title,
        mrp: Number(v.mrp),
        sellingPrice: Number(v.sellingPrice),
        totalAvailable: v.inventories.reduce((sum, inv) => sum + inv.availableQuantity, 0),
      })),
    }));
  }

  static async createProduct(
    userId: string,
    input: z.infer<typeof sellerProductCreateSchema>,
    meta?: RequestMeta
  ) {
    const seller = await SellerService.requireSellerForUser(userId);
    if (seller.status !== SellerStatus.ACTIVE) {
      throw new ForbiddenError('Only KYC-approved ACTIVE sellers can publish catalog products.');
    }

    const existingSku = await prisma.productVariant.findUnique({
      where: { sku: input.variant.sku },
    });
    if (existingSku) {
      throw new ConflictError(`SKU ${input.variant.sku} already exists.`);
    }

    const baseSlug = slugify(input.name);
    const uniqueSlug = `${baseSlug}-${Date.now().toString(36).slice(-5)}`;

    const created = await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          sellerId: seller.id,
          categoryId: input.categoryId,
          brandId: input.brandId ?? null,
          name: input.name,
          slug: uniqueSlug,
          shortDescription: input.shortDescription ?? null,
          description: input.description ?? null,
          hsnCode: input.hsnCode,
          gstRate: input.gstRate,
          isPerishable: input.isPerishable,
          isVeg: input.isVeg,
          approvalStatus: ApprovalStatus.PENDING_APPROVAL,
          images: {
            create: {
              url: input.imageUrl,
              altText: input.name,
              isPrimary: true,
              sortOrder: 0,
            },
          },
          variants: {
            create: {
              sku: input.variant.sku,
              title: input.variant.title,
              unitValue: input.variant.unitValue,
              unitMeasure: input.variant.unitMeasure,
              mrp: input.variant.mrp,
              sellingPrice: input.variant.sellingPrice,
              maxOrderQty: input.variant.maxOrderQty,
              isDefault: true,
            },
          },
          approvalHistory: {
            create: {
              toStatus: ApprovalStatus.PENDING_APPROVAL,
              remarks: 'Submitted by seller',
              reviewedBy: userId,
            },
          },
        },
        include: { variants: true },
      });
      return product;
    });

    await AuditService.log({
      actorId: userId,
      actorRole: 'SELLER',
      action: 'SELLER_PRODUCT_CREATED',
      resourceType: 'product',
      resourceId: created.id,
      afterState: { name: created.name, sku: input.variant.sku },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return created;
  }

  static async updateMyProduct(
    userId: string,
    productId: string,
    input: z.infer<typeof sellerProductUpdateSchema>
  ) {
    const seller = await SellerService.requireSellerForUser(userId);
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { variants: true },
    });
    if (!product) throw new NotFoundError('Product not found');
    if (product.sellerId !== seller.id) {
      throw new ForbiddenError('You can only modify your own catalog products');
    }

    if (input.mrp !== undefined || input.sellingPrice !== undefined) {
      const targetVariant = input.variantId
        ? product.variants.find((v) => v.id === input.variantId)
        : product.variants[0];
      if (!targetVariant) throw new NotFoundError('Variant not found');

      const nextMrp = input.mrp ?? Number(targetVariant.mrp);
      const nextPrice = input.sellingPrice ?? Number(targetVariant.sellingPrice);
      if (nextPrice > nextMrp) {
        throw new BusinessRuleError('Selling price cannot exceed MRP');
      }

      await prisma.productVariant.update({
        where: { id: targetVariant.id },
        data: { mrp: nextMrp, sellingPrice: nextPrice },
      });
    }

    if (input.imageUrl) {
      await prisma.productImage.updateMany({
        where: { productId: product.id, isPrimary: true },
        data: { url: input.imageUrl },
      });
    }

    const updated = await prisma.product.update({
      where: { id: product.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.shortDescription !== undefined
          ? { shortDescription: input.shortDescription }
          : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.hsnCode !== undefined ? { hsnCode: input.hsnCode } : {}),
        ...(input.gstRate !== undefined ? { gstRate: input.gstRate } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      include: { variants: true },
    });

    return updated;
  }

  static async listWarehousesAndAssociations(userId: string) {
    const seller = await SellerService.requireSellerForUser(userId);
    const [allWarehouses, associations] = await Promise.all([
      prisma.warehouse.findMany({ orderBy: { name: 'asc' } }),
      prisma.sellerWarehouse.findMany({ where: { sellerId: seller.id } }),
    ]);

    const assocMap = new Map(associations.map((a) => [a.warehouseId, a.isActive]));
    return allWarehouses.map((wh) => ({
      id: wh.id,
      code: wh.code,
      name: wh.name,
      city: wh.city,
      state: wh.state,
      pincode: wh.pincode,
      status: wh.status,
      isAssociated: assocMap.get(wh.id) ?? false,
    }));
  }

  static async toggleWarehouseAssociation(userId: string, warehouseId: string, isActive: boolean) {
    const seller = await SellerService.requireSellerForUser(userId);
    const wh = await prisma.warehouse.findUnique({ where: { id: warehouseId } });
    if (!wh) throw new NotFoundError('Warehouse not found');

    const link = await prisma.sellerWarehouse.upsert({
      where: { sellerId_warehouseId: { sellerId: seller.id, warehouseId } },
      update: { isActive },
      create: { sellerId: seller.id, warehouseId, isActive },
    });
    return link;
  }

  static async listMyInventory(userId: string) {
    const seller = await SellerService.requireSellerForUser(userId);
    const rows = await prisma.warehouseInventory.findMany({
      where: { sellerId: seller.id },
      orderBy: [{ warehouseId: 'asc' }],
      include: {
        warehouse: { select: { id: true, code: true, name: true, city: true } },
        variant: {
          include: { product: { select: { id: true, name: true } } },
        },
      },
    });

    return rows.map((r) => ({
      id: r.id,
      warehouseId: r.warehouseId,
      warehouseCode: r.warehouse.code,
      warehouseName: r.warehouse.name,
      variantId: r.variantId,
      sku: r.variant.sku,
      productName: r.variant.product.name,
      variantTitle: r.variant.title,
      binCode: r.binCode,
      totalQuantity: r.totalQuantity,
      availableQuantity: r.availableQuantity,
      reservedQuantity: r.reservedQuantity,
      damagedQuantity: r.damagedQuantity,
      expiredQuantity: r.expiredQuantity,
      reorderLevel: r.reorderLevel,
    }));
  }

  static async updateMyStock(
    userId: string,
    input: z.infer<typeof sellerStockUpdateSchema>,
    meta?: RequestMeta
  ) {
    const seller = await SellerService.requireSellerForUser(userId);
    const variant = await prisma.productVariant.findUnique({
      where: { id: input.variantId },
      include: { product: true },
    });
    if (!variant || variant.product.sellerId !== seller.id) {
      throw new ForbiddenError('Cannot update inventory for another seller product');
    }

    const assoc = await prisma.sellerWarehouse.findUnique({
      where: { sellerId_warehouseId: { sellerId: seller.id, warehouseId: input.warehouseId } },
    });
    if (!assoc || !assoc.isActive) {
      throw new BusinessRuleError('Associate this dark store with your seller profile first.');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.warehouseInventory.findUnique({
        where: {
          warehouseId_variantId_sellerId: {
            warehouseId: input.warehouseId,
            variantId: input.variantId,
            sellerId: seller.id,
          },
        },
      });

      const currentAvail = existing?.availableQuantity ?? 0;
      const currentTotal = existing?.totalQuantity ?? 0;
      const nextAvail = currentAvail + input.quantityDelta;
      const nextTotal = currentTotal + input.quantityDelta;

      if (nextAvail < 0 || nextTotal < 0) {
        throw new BusinessRuleError(
          `Insufficient available stock (${currentAvail}) for delta ${input.quantityDelta}.`,
          'NEGATIVE_STOCK_PREVENTED'
        );
      }

      if (existing) {
        return tx.warehouseInventory.update({
          where: { id: existing.id },
          data: {
            availableQuantity: nextAvail,
            totalQuantity: nextTotal,
            ...(input.binCode ? { binCode: input.binCode } : {}),
          },
        });
      }

      return tx.warehouseInventory.create({
        data: {
          warehouseId: input.warehouseId,
          variantId: input.variantId,
          sellerId: seller.id,
          binCode: input.binCode ?? 'A1-R1-B1',
          totalQuantity: nextTotal,
          availableQuantity: nextAvail,
        },
      });
    });

    await AuditService.log({
      actorId: userId,
      actorRole: 'SELLER',
      action: 'SELLER_STOCK_UPDATED',
      resourceType: 'warehouse_inventory',
      resourceId: updated.id,
      afterState: {
        quantityDelta: input.quantityDelta,
        availableQuantity: updated.availableQuantity,
      },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return updated;
  }

  static async listMyOrders(userId: string) {
    const seller = await SellerService.requireSellerForUser(userId);
    const orders = await prisma.fulfillmentOrder.findMany({
      where: { sellerId: seller.id },
      orderBy: { createdAt: 'desc' },
      include: {
        warehouse: { select: { name: true, city: true } },
        parentOrder: {
          select: {
            orderNumber: true,
            paymentMethod: true,
            paymentStatus: true,
            address: { select: { city: true, pincode: true } },
          },
        },
        items: true,
      },
    });

    return orders.map((o) => ({
      id: o.id,
      childOrderNumber: o.childOrderNumber,
      parentOrderNumber: o.parentOrder.orderNumber,
      status: o.status,
      warehouseName: o.warehouse.name,
      customerCity: o.parentOrder.address?.city ?? '',
      customerPincode: o.parentOrder.address?.pincode ?? '',
      paymentMethod: o.parentOrder.paymentMethod,
      subtotalAmount: Number(o.subtotalAmount),
      taxAmount: Number(o.taxAmount),
      totalAmount: Number(o.totalAmount),
      itemCount: o.items.reduce((s, i) => s + i.quantity, 0),
      items: o.items.map((i) => ({
        id: i.id,
        sku: i.sku,
        productName: i.productName,
        variantTitle: i.variantTitle,
        quantity: i.quantity,
        lineTotal: Number(i.lineTotal),
      })),
      createdAt: o.createdAt.toISOString(),
    }));
  }

  static async processMyOrder(
    userId: string,
    fulfillmentOrderId: string,
    input: z.infer<typeof sellerOrderProcessSchema>
  ) {
    const seller = await SellerService.requireSellerForUser(userId);
    const order = await prisma.fulfillmentOrder.findUnique({ where: { id: fulfillmentOrderId } });
    if (!order) throw new NotFoundError('Fulfillment order not found');
    if (order.sellerId !== seller.id) {
      throw new ForbiddenError('Not authorized to process this order');
    }

    if (input.action === 'CONFIRM') {
      if (order.status !== OrderStatus.PLACED && order.status !== OrderStatus.CONFIRMED) {
        throw new BusinessRuleError(`Order cannot be confirmed from status ${order.status}`);
      }
      return prisma.$transaction(async (tx) => {
        const updated = await tx.fulfillmentOrder.update({
          where: { id: order.id },
          data: { status: OrderStatus.PROCESSING },
        });
        await tx.orderStatusHistory.create({
          data: {
            parentOrderId: order.parentOrderId,
            fulfillmentOrderId: order.id,
            fromStatus: order.status,
            toStatus: OrderStatus.PROCESSING,
            actorId: userId,
            actorRole: 'SELLER',
            notes: input.notes ?? 'Seller confirmed order for dark store picking',
          },
        });
        return updated;
      });
    }

    return prisma.orderStatusHistory.create({
      data: {
        parentOrderId: order.parentOrderId,
        fulfillmentOrderId: order.id,
        fromStatus: order.status,
        toStatus: order.status,
        actorId: userId,
        actorRole: 'SELLER',
        notes: input.notes ?? 'Seller flagged fulfillment issue',
      },
    });
  }

  static async getFinancials(userId: string) {
    const seller = await SellerService.requireSellerForUser(userId);
    const [commissions, settlements, payouts] = await Promise.all([
      prisma.sellerCommission.findMany({
        where: { sellerId: seller.id },
        orderBy: { createdAt: 'desc' },
        include: { fulfillmentOrder: { select: { childOrderNumber: true } } },
      }),
      prisma.sellerSettlement.findMany({
        where: { sellerId: seller.id },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.sellerPayout.findMany({
        where: { sellerId: seller.id },
        orderBy: { paidAt: 'desc' },
      }),
    ]);

    return {
      commissions: commissions.map((c) => ({
        id: c.id,
        childOrderNumber: c.fulfillmentOrder.childOrderNumber,
        grossAmount: Number(c.grossAmount),
        commissionRate: Number(c.commissionRate),
        commissionAmount: Number(c.commissionAmount),
        gstOnCommission: Number(c.gstOnCommission),
        netSellerPayable: Number(c.netSellerPayable),
        status: c.status,
        createdAt: c.createdAt.toISOString(),
      })),
      settlements: settlements.map((s) => ({
        id: s.id,
        settlementNumber: s.settlementNumber,
        grossTotal: Number(s.grossTotal),
        commissionTotal: Number(s.commissionTotal),
        deductionsTotal: Number(s.deductionsTotal),
        netPayout: Number(s.netPayout),
        status: s.status,
        periodStart: s.periodStart.toISOString(),
        periodEnd: s.periodEnd.toISOString(),
      })),
      payouts: payouts.map((p) => ({
        id: p.id,
        amount: Number(p.amount),
        utrNumber: p.utrNumber,
        bankAccountMasked: p.bankAccountMasked,
        status: p.status,
        paidAt: p.paidAt.toISOString(),
      })),
    };
  }
}

export type SellerOrderDTO = Awaited<ReturnType<typeof SellerService.listMyOrders>>[number];
export type PrismaTransactionClient = Prisma.TransactionClient;
