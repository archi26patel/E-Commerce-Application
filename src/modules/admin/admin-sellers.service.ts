import { KycStatus, SellerStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { BusinessRuleError, NotFoundError } from '@/lib/errors';
import { AuditService } from '@/modules/audit/audit.service';

export class AdminSellersService {
  static async listSellers(filters?: { status?: string; kycStatus?: string; query?: string }) {
    const sellers = await prisma.seller.findMany({
      where: {
        ...(filters?.status ? { status: filters.status as SellerStatus } : {}),
        ...(filters?.kycStatus ? { kycStatus: filters.kycStatus as KycStatus } : {}),
        ...(filters?.query
          ? {
              OR: [
                { storeName: { contains: filters.query, mode: 'insensitive' } },
                { sellerCode: { contains: filters.query, mode: 'insensitive' } },
                { gstin: { contains: filters.query, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            email: true,
            phone: true,
            profile: { select: { fullName: true } },
          },
        },
        businessProfile: {
          select: {
            legalName: true,
            tradeName: true,
            businessType: true,
            panMasked: true,
            stateCode: true,
            pincode: true,
          },
        },
        _count: {
          select: {
            products: true,
            kycDocuments: true,
            fulfillmentOrders: true,
          },
        },
      },
    });

    return sellers.map((s) => ({
      id: s.id,
      sellerCode: s.sellerCode,
      storeName: s.storeName,
      gstin: s.gstin,
      stateCode: s.stateCode,
      status: s.status,
      kycStatus: s.kycStatus,
      ratingAvg: Number(s.ratingAvg),
      createdAt: s.createdAt.toISOString(),
      ownerName: s.user.profile?.fullName ?? 'Seller Owner',
      ownerEmail: s.user.email,
      ownerPhone: s.user.phone,
      businessProfile: s.businessProfile,
      counts: s._count,
    }));
  }

  static async getSellerDetail(sellerId: string) {
    const seller = await prisma.seller.findUnique({
      where: { id: sellerId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            phone: true,
            status: true,
            profile: { select: { fullName: true } },
          },
        },
        businessProfile: {
          select: {
            id: true,
            legalName: true,
            tradeName: true,
            businessType: true,
            gstin: true,
            panMasked: true,
            fssaiNumber: true,
            pickupAddress: true,
            stateCode: true,
            pincode: true,
            supportEmail: true,
            supportPhone: true,
            updatedAt: true,
          },
        },
        kycDocuments: {
          orderBy: { createdAt: 'desc' },
        },
        bankAccounts: {
          select: {
            id: true,
            accountHolderName: true,
            accountNumberMasked: true,
            ifscCode: true,
            bankName: true,
            isVerified: true,
            isPrimary: true,
          },
        },
        warehouses: {
          include: {
            warehouse: {
              select: { id: true, code: true, name: true, city: true, status: true },
            },
          },
        },
        statusHistory: {
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        _count: {
          select: { products: true, fulfillmentOrders: true, settlements: true },
        },
      },
    });

    if (!seller) {
      throw new NotFoundError('Seller not found');
    }

    return {
      ...seller,
      ratingAvg: Number(seller.ratingAvg),
      createdAt: seller.createdAt.toISOString(),
      updatedAt: seller.updatedAt.toISOString(),
      approvedAt: seller.approvedAt?.toISOString() ?? null,
    };
  }

  static async reviewKyc(
    sellerId: string,
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: { decision: 'APPROVE' | 'REJECT'; remarks: string; documentId?: string }
  ) {
    const seller = await prisma.seller.findUnique({
      where: { id: sellerId },
      include: { kycDocuments: true },
    });
    if (!seller) {
      throw new NotFoundError('Seller not found');
    }

    const beforeState = { status: seller.status, kycStatus: seller.kycStatus };

    const updated = await prisma.$transaction(async (tx) => {
      if (input.documentId) {
        await tx.sellerKycDocument.update({
          where: { id: input.documentId },
          data: {
            status: input.decision === 'APPROVE' ? KycStatus.APPROVED : KycStatus.REJECTED,
            rejectionReason: input.decision === 'REJECT' ? input.remarks : null,
            reviewedBy: actor.id,
            reviewedAt: new Date(),
          },
        });
      } else {
        await tx.sellerKycDocument.updateMany({
          where: { sellerId },
          data: {
            status: input.decision === 'APPROVE' ? KycStatus.APPROVED : KycStatus.REJECTED,
            rejectionReason: input.decision === 'REJECT' ? input.remarks : null,
            reviewedBy: actor.id,
            reviewedAt: new Date(),
          },
        });
      }

      const nextStatus =
        input.decision === 'APPROVE' ? SellerStatus.ACTIVE : SellerStatus.REJECTED;
      const nextKycStatus = input.decision === 'APPROVE' ? KycStatus.APPROVED : KycStatus.REJECTED;

      const updatedSeller = await tx.seller.update({
        where: { id: sellerId },
        data: {
          status: nextStatus,
          kycStatus: nextKycStatus,
          approvedBy: input.decision === 'APPROVE' ? actor.id : null,
          approvedAt: input.decision === 'APPROVE' ? new Date() : null,
        },
      });

      if (input.decision === 'APPROVE') {
        await tx.sellerBankAccount.updateMany({
          where: { sellerId },
          data: { isVerified: true },
        });
      }

      await tx.sellerStatusHistory.create({
        data: {
          sellerId,
          fromStatus: seller.status,
          toStatus: nextStatus,
          reason: input.remarks,
          changedBy: actor.id,
        },
      });

      return updatedSeller;
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: input.decision === 'APPROVE' ? 'SELLER_KYC_APPROVED' : 'SELLER_KYC_REJECTED',
      resourceType: 'seller',
      resourceId: sellerId,
      beforeState,
      afterState: { status: updated.status, kycStatus: updated.kycStatus, remarks: input.remarks },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return updated;
  }

  static async updateSellerStatus(
    sellerId: string,
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: { status: 'ACTIVE' | 'SUSPENDED'; reason: string }
  ) {
    const seller = await prisma.seller.findUnique({ where: { id: sellerId } });
    if (!seller) {
      throw new NotFoundError('Seller not found');
    }

    if (input.status === 'ACTIVE' && seller.kycStatus !== KycStatus.APPROVED) {
      throw new BusinessRuleError('Cannot activate seller until KYC is approved');
    }

    const beforeState = { status: seller.status };

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.seller.update({
        where: { id: sellerId },
        data: { status: input.status as SellerStatus },
      });

      await tx.sellerStatusHistory.create({
        data: {
          sellerId,
          fromStatus: seller.status,
          toStatus: input.status as SellerStatus,
          reason: input.reason,
          changedBy: actor.id,
        },
      });

      return next;
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: input.status === 'SUSPENDED' ? 'SELLER_SUSPENDED' : 'SELLER_ACTIVATED',
      resourceType: 'seller',
      resourceId: sellerId,
      beforeState,
      afterState: { status: updated.status, reason: input.reason },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return updated;
  }
}
