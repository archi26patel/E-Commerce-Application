import {
  DiscountType,
  InventoryMovementType,
  NotificationType,
  OrderStatus,
  PaymentMethod,
  PaymentState,
  Prisma,
  ReservationStatus,
} from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { BusinessRuleError, ForbiddenError } from '@/lib/errors';
import { encryptSensitiveText, generateNumericOtp, hashTokenSha256 } from '@/lib/crypto/tokens';
import { calculateDistanceKm, estimateDeliveryMinutes } from '@/utils/geo';
import { calculateGstBreakdown } from '@/utils/gst';
import { roundCurrency } from '@/utils/format';
import { RealtimeBus } from '@/lib/realtime/bus';
import { NotificationService } from '@/modules/notifications/notification.service';

export interface CheckoutSplitLine {
  cartItemId: string;
  variantId: string;
  sku: string;
  productName: string;
  variantTitle: string;
  hsnCode: string;
  gstRate: number;
  quantity: number;
  unitMrp: number;
  unitPrice: number;
  lineTotal: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTaxAmount: number;
  availableQuantity: number;
}

export interface CheckoutSplitGroup {
  splitKey: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  warehouseCity: string;
  sellerId: string;
  sellerName: string;
  sellerStateCode: string;
  distanceKm: number;
  etaMinutes: number;
  subtotal: number;
  discountAllocated: number;
  taxTotal: number;
  groupTotal: number;
  lines: CheckoutSplitLine[];
}

export interface CheckoutPreviewResult {
  address: {
    id: string;
    recipientName: string;
    phone: string;
    line1: string;
    line2: string | null;
    landmark: string | null;
    city: string;
    state: string;
    stateCode: string;
    pincode: string;
    latitude: number;
    longitude: number;
  };
  coupon: {
    id: string;
    code: string;
    discountAmount: number;
  } | null;
  splits: CheckoutSplitGroup[];
  pricing: {
    mrpTotal: number;
    subtotal: number;
    discountAmount: number;
    deliveryFee: number;
    handlingFee: number;
    taxAmount: number;
    totalPayable: number;
    codEligible: boolean;
    codMaxOrderAmount: number;
  };
}

export class CheckoutService {
  static async loadPlatformFees() {
    const rows = await prisma.systemSetting.findMany({
      where: {
        key: {
          in: [
            'delivery.fee_flat',
            'delivery.free_threshold',
            'platform.handling_fee',
            'payment.cod_max_amount',
          ],
        },
      },
    });
    const map = new Map(rows.map((r) => [r.key, r.value]));
    return {
      deliveryFeeFlat: Number(map.get('delivery.fee_flat') ?? 25),
      freeDeliveryThreshold: Number(map.get('delivery.free_threshold') ?? 299),
      handlingFee: Number(map.get('platform.handling_fee') ?? 5),
      codMaxOrderAmount: Number(map.get('payment.cod_max_amount') ?? 3000),
    };
  }

  static async previewCheckout(
    userId: string,
    addressId: string
  ): Promise<CheckoutPreviewResult> {
    const [address, cart, fees] = await Promise.all([
      prisma.userAddress.findUnique({ where: { id: addressId } }),
      prisma.cart.findUnique({
        where: { userId },
        include: {
          items: {
            orderBy: { createdAt: 'asc' },
            include: {
              warehouse: true,
              variant: {
                include: {
                  product: {
                    include: {
                      seller: true,
                    },
                  },
                },
              },
            },
          },
        },
      }),
      this.loadPlatformFees(),
    ]);

    if (!address || address.userId !== userId) {
      throw new ForbiddenError('Delivery address not found on your account');
    }

    if (!cart || cart.items.length === 0) {
      throw new BusinessRuleError('Your cart is empty. Add items before checking out.');
    }

    const custLat = Number(address.latitude);
    const custLng = Number(address.longitude);

    // Fetch exact live inventories for cart items
    const invRows = await prisma.warehouseInventory.findMany({
      where: {
        OR: cart.items.map((item) => ({
          warehouseId: item.warehouseId,
          variantId: item.variantId,
          sellerId: item.variant.product.sellerId,
        })),
      },
    });

    const invMap = new Map(
      invRows.map((row) => [`${row.warehouseId}:${row.variantId}:${row.sellerId}`, row])
    );

    const groupMap = new Map<string, CheckoutSplitGroup>();
    let mrpTotal = 0;
    let subtotal = 0;

    for (const item of cart.items) {
      const product = item.variant.product;
      if (product.approvalStatus !== 'APPROVED' || !product.isActive || !item.variant.isActive) {
        throw new BusinessRuleError(`"${product.name}" is currently unavailable for checkout`);
      }

      if (item.warehouse.status !== 'ACTIVE') {
        throw new BusinessRuleError(
          `Dark store "${item.warehouse.name}" is temporarily offline`
        );
      }

      const distKm = calculateDistanceKm(
        custLat,
        custLng,
        Number(item.warehouse.latitude),
        Number(item.warehouse.longitude)
      );
      if (distKm > Number(item.warehouse.serviceableRadiusKm)) {
        throw new BusinessRuleError(
          `"${product.name}" in ${item.warehouse.name} is outside your selected address delivery radius (${distKm.toFixed(1)} km > ${Number(item.warehouse.serviceableRadiusKm)} km).`
        );
      }

      const key = `${item.warehouseId}:${item.variantId}:${product.sellerId}`;
      const inv = invMap.get(key);
      const availableQty = inv?.availableQuantity ?? 0;

      if (availableQty < item.quantity) {
        throw new BusinessRuleError(
          `Insufficient stock for "${product.name}" (${availableQty} available, ${item.quantity} requested)`
        );
      }

      const unitMrp = Number(item.variant.mrp);
      const unitPrice = Number(item.variant.sellingPrice);
      const lineTotal = roundCurrency(unitPrice * item.quantity);
      const gstRate = Number(product.gstRate);
      const gst = calculateGstBreakdown({
        amount: lineTotal,
        gstRatePercent: gstRate,
        sellerStateCode: product.seller.stateCode,
        customerStateCode: address.stateCode,
        isTaxInclusive: true,
      });

      mrpTotal = roundCurrency(mrpTotal + unitMrp * item.quantity);
      subtotal = roundCurrency(subtotal + lineTotal);

      const splitKey = `${item.warehouseId}::${product.sellerId}`;
      const existingGroup = groupMap.get(splitKey);
      const line: CheckoutSplitLine = {
        cartItemId: item.id,
        variantId: item.variantId,
        sku: item.variant.sku,
        productName: product.name,
        variantTitle: item.variant.title,
        hsnCode: product.hsnCode,
        gstRate,
        quantity: item.quantity,
        unitMrp,
        unitPrice,
        lineTotal,
        taxableAmount: gst.taxableAmount,
        cgstAmount: gst.cgstAmount,
        sgstAmount: gst.sgstAmount,
        igstAmount: gst.igstAmount,
        totalTaxAmount: gst.totalTaxAmount,
        availableQuantity: availableQty,
      };

      if (existingGroup) {
        existingGroup.lines.push(line);
        existingGroup.subtotal = roundCurrency(existingGroup.subtotal + lineTotal);
        existingGroup.taxTotal = roundCurrency(existingGroup.taxTotal + gst.totalTaxAmount);
      } else {
        groupMap.set(splitKey, {
          splitKey,
          warehouseId: item.warehouse.id,
          warehouseCode: item.warehouse.code,
          warehouseName: item.warehouse.name,
          warehouseCity: item.warehouse.city,
          sellerId: product.seller.id,
          sellerName: product.seller.storeName,
          sellerStateCode: product.seller.stateCode,
          distanceKm: roundCurrency(distKm),
          etaMinutes: estimateDeliveryMinutes(distKm),
          subtotal: lineTotal,
          discountAllocated: 0,
          taxTotal: gst.totalTaxAmount,
          groupTotal: lineTotal,
          lines: [line],
        });
      }
    }

    // Re-validate coupon strictly server-side
    let deliveryFee = subtotal >= fees.freeDeliveryThreshold ? 0 : fees.deliveryFeeFlat;
    const handlingFee = fees.handlingFee;
    let couponDiscount = 0;
    let appliedCoupon: { id: string; code: string; discountAmount: number } | null = null;

    if (cart.couponCode) {
      const coupon = await prisma.coupon.findUnique({ where: { code: cart.couponCode } });
      const now = new Date();
      if (
        coupon &&
        coupon.isActive &&
        coupon.startsAt <= now &&
        coupon.endsAt >= now &&
        subtotal >= Number(coupon.minOrderAmount)
      ) {
        const [totalUsed, userUsed] = await Promise.all([
          prisma.couponUsage.count({ where: { couponId: coupon.id } }),
          prisma.couponUsage.count({ where: { couponId: coupon.id, userId } }),
        ]);

        const withinTotalLimit =
          coupon.usageLimitTotal === null || totalUsed < coupon.usageLimitTotal;
        const withinUserLimit = userUsed < coupon.usageLimitPerUser;

        if (withinTotalLimit && withinUserLimit) {
          if (coupon.discountType === DiscountType.FLAT) {
            couponDiscount = Math.min(Number(coupon.discountValue), subtotal);
          } else if (coupon.discountType === DiscountType.PERCENTAGE) {
            const pct = roundCurrency((subtotal * Number(coupon.discountValue)) / 100);
            couponDiscount = coupon.maxDiscountAmount
              ? Math.min(pct, Number(coupon.maxDiscountAmount), subtotal)
              : Math.min(pct, subtotal);
          } else if (coupon.discountType === DiscountType.FREE_DELIVERY) {
            couponDiscount = deliveryFee;
            deliveryFee = 0;
          }
          couponDiscount = roundCurrency(couponDiscount);
          appliedCoupon = {
            id: coupon.id,
            code: coupon.code,
            discountAmount: couponDiscount,
          };
        }
      }
    }

    const splits = Array.from(groupMap.values());
    // Proportional discount allocation across child splits
    let remainingDiscount =
      appliedCoupon && cart.couponCode && deliveryFee === 0 && couponDiscount === 0
        ? 0
        : couponDiscount;

    splits.forEach((group, index) => {
      const isLast = index === splits.length - 1;
      const share =
        subtotal > 0
          ? isLast
            ? roundCurrency(remainingDiscount)
            : roundCurrency((group.subtotal / subtotal) * couponDiscount)
          : 0;
      const safeShare = Math.min(group.subtotal, share);
      remainingDiscount = roundCurrency(remainingDiscount - safeShare);
      group.discountAllocated = safeShare;
      group.groupTotal = roundCurrency(group.subtotal - safeShare);
    });

    const taxAmount = roundCurrency(splits.reduce((sum, s) => sum + s.taxTotal, 0));
    const discountOnGoods = roundCurrency(
      splits.reduce((sum, s) => sum + s.discountAllocated, 0)
    );
    const totalPayable = roundCurrency(
      Math.max(0, subtotal - discountOnGoods + deliveryFee + handlingFee)
    );

    return {
      address: {
        id: address.id,
        recipientName: address.recipientName,
        phone: address.phone,
        line1: address.line1,
        line2: address.line2,
        landmark: address.landmark,
        city: address.city,
        state: address.state,
        stateCode: address.stateCode,
        pincode: address.pincode,
        latitude: custLat,
        longitude: custLng,
      },
      coupon: appliedCoupon,
      splits,
      pricing: {
        mrpTotal,
        subtotal,
        discountAmount: discountOnGoods,
        deliveryFee,
        handlingFee,
        taxAmount,
        totalPayable,
        codEligible: totalPayable <= fees.codMaxOrderAmount,
        codMaxOrderAmount: fees.codMaxOrderAmount,
      },
    };
  }

  static async releaseExpiredReservations(): Promise<number> {
    const expired = await prisma.inventoryReservation.findMany({
      where: {
        status: ReservationStatus.ACTIVE,
        expiresAt: { lt: new Date() },
      },
      include: { order: { select: { status: true } } },
    });

    let releasedCount = 0;
    for (const res of expired) {
      if (res.order.status !== OrderStatus.PENDING_PAYMENT) continue;
      await prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<
          Array<{ id: string; available_quantity: number; reserved_quantity: number }>
        >(Prisma.sql`
          SELECT id, available_quantity, reserved_quantity
          FROM warehouse_inventory
          WHERE warehouse_id = ${res.warehouseId}::uuid
            AND variant_id = ${res.variantId}::uuid
            AND seller_id = ${res.sellerId}::uuid
          FOR UPDATE
        `);
        const inv = locked[0];
        if (inv && inv.reserved_quantity >= res.quantity) {
          await tx.warehouseInventory.update({
            where: { id: inv.id },
            data: {
              availableQuantity: { increment: res.quantity },
              reservedQuantity: { decrement: res.quantity },
            },
          });
          await tx.inventoryMovement.create({
            data: {
              warehouseId: res.warehouseId,
              variantId: res.variantId,
              sellerId: res.sellerId,
              movementType: InventoryMovementType.RELEASE,
              quantityDelta: res.quantity,
              beforeAvailable: inv.available_quantity,
              afterAvailable: inv.available_quantity + res.quantity,
              referenceType: 'RESERVATION_TTL_EXPIRED',
              referenceId: res.orderId,
              notes: 'Released expired unpaid reservation',
            },
          });
        }
        await tx.inventoryReservation.update({
          where: { id: res.id },
          data: { status: ReservationStatus.EXPIRED },
        });
        await tx.order.update({
          where: { id: res.orderId },
          data: { status: OrderStatus.CANCELLED },
        });
        await tx.fulfillmentOrder.updateMany({
          where: { parentOrderId: res.orderId },
          data: { status: OrderStatus.CANCELLED },
        });
      });
      releasedCount += 1;
    }

    return releasedCount;
  }

  static async placeOrder(
    userId: string,
    input: {
      addressId: string;
      paymentMethod: PaymentMethod;
      idempotencyKey: string;
      notes?: string;
    }
  ) {
    // 1. Idempotency fast path
    const existing = await prisma.order.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: { fulfillmentOrders: true, items: true, address: true },
    });
    if (existing) {
      if (existing.userId !== userId) {
        throw new ForbiddenError('Idempotency key belongs to another user');
      }
      return { order: existing, deduplicated: true };
    }

    // 2. Recompute complete cart splits & pricing on the backend
    const preview = await this.previewCheckout(userId, input.addressId);

    if (input.paymentMethod === PaymentMethod.COD && !preview.pricing.codEligible) {
      throw new BusinessRuleError(
        `Cash on Delivery is available up to ₹${preview.pricing.codMaxOrderAmount}. Use Razorpay online payment.`
      );
    }

    const orderNumber = `QK-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 89)}`;
    const initialStatus =
      input.paymentMethod === PaymentMethod.COD ? OrderStatus.PLACED : OrderStatus.PENDING_PAYMENT;

    // Collect deterministic sorted lock targets to prevent PostgreSQL deadlocks
    const lockTargets = preview.splits
      .flatMap((split) =>
        split.lines.map((line) => ({
          warehouseId: split.warehouseId,
          variantId: line.variantId,
          sellerId: split.sellerId,
          quantity: line.quantity,
          productName: line.productName,
          sortKey: `${split.warehouseId}:${line.variantId}:${split.sellerId}`,
        }))
      )
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey));

    try {
      const createdOrder = await prisma.$transaction(async (tx) => {
        // Lock all inventory rows in deterministic order & verify stock
        const lockedInventories = new Map<
          string,
          { id: string; availableQuantity: number }
        >();

        for (const target of lockTargets) {
          const locked = await tx.$queryRaw<
            Array<{ id: string; available_quantity: number }>
          >(Prisma.sql`
            SELECT id, available_quantity
            FROM warehouse_inventory
            WHERE warehouse_id = ${target.warehouseId}::uuid
              AND variant_id = ${target.variantId}::uuid
              AND seller_id = ${target.sellerId}::uuid
            FOR UPDATE
          `);

          const row = locked[0];
          if (!row || row.available_quantity < target.quantity) {
            throw new BusinessRuleError(
              `Insufficient stock for "${target.productName}" during checkout reservation`
            );
          }
          lockedInventories.set(target.sortKey, {
            id: row.id,
            availableQuantity: row.available_quantity,
          });
        }

        // Create parent order
        const parent = await tx.order.create({
          data: {
            orderNumber,
            userId,
            idempotencyKey: input.idempotencyKey,
            status: initialStatus,
            paymentMethod: input.paymentMethod,
            paymentStatus: PaymentState.PENDING,
            subtotalAmount: preview.pricing.subtotal,
            discountAmount: preview.pricing.discountAmount,
            deliveryFee: preview.pricing.deliveryFee,
            handlingFee: preview.pricing.handlingFee,
            taxAmount: preview.pricing.taxAmount,
            totalAmount: preview.pricing.totalPayable,
            couponCode: preview.coupon?.code ?? null,
            notes: input.notes ?? null,
            address: {
              create: {
                recipientName: preview.address.recipientName,
                phone: preview.address.phone,
                line1: preview.address.line1,
                line2: preview.address.line2,
                landmark: preview.address.landmark,
                city: preview.address.city,
                state: preview.address.state,
                stateCode: preview.address.stateCode,
                pincode: preview.address.pincode,
                latitude: preview.address.latitude,
                longitude: preview.address.longitude,
              },
            },
          },
        });

        const reservationExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

        for (let idx = 0; idx < preview.splits.length; idx++) {
          const split = preview.splits[idx]!;
          const rawOtp = generateNumericOtp(4);
          const child = await tx.fulfillmentOrder.create({
            data: {
              childOrderNumber: `${orderNumber}-C${idx + 1}`,
              parentOrderId: parent.id,
              warehouseId: split.warehouseId,
              sellerId: split.sellerId,
              status: initialStatus,
              subtotalAmount: split.subtotal,
              discountAmount: split.discountAllocated,
              taxAmount: split.taxTotal,
              totalAmount: split.groupTotal,
              deliveryOtpHash: hashTokenSha256(rawOtp),
              deliveryOtpEncrypted: encryptSensitiveText(rawOtp),
              estimatedDeliveryAt: new Date(Date.now() + split.etaMinutes * 60 * 1000),
            },
          });

          for (const line of split.lines) {
            await tx.orderItem.create({
              data: {
                parentOrderId: parent.id,
                fulfillmentOrderId: child.id,
                variantId: line.variantId,
                sku: line.sku,
                productName: line.productName,
                variantTitle: line.variantTitle,
                hsnCode: line.hsnCode,
                quantity: line.quantity,
                unitMrp: line.unitMrp,
                unitPrice: line.unitPrice,
                taxableAmount: line.taxableAmount,
                gstRate: line.gstRate,
                cgstAmount: line.cgstAmount,
                sgstAmount: line.sgstAmount,
                igstAmount: line.igstAmount,
                lineTotal: line.lineTotal,
              },
            });

            const lockKey = `${split.warehouseId}:${line.variantId}:${split.sellerId}`;
            const lockedRow = lockedInventories.get(lockKey)!;

            await tx.warehouseInventory.update({
              where: { id: lockedRow.id },
              data: {
                availableQuantity: { decrement: line.quantity },
                reservedQuantity: { increment: line.quantity },
              },
            });

            await tx.inventoryReservation.create({
              data: {
                orderId: parent.id,
                fulfillmentOrderId: child.id,
                warehouseId: split.warehouseId,
                variantId: line.variantId,
                sellerId: split.sellerId,
                quantity: line.quantity,
                status:
                  input.paymentMethod === PaymentMethod.COD
                    ? ReservationStatus.ACTIVE
                    : ReservationStatus.ACTIVE,
                expiresAt: reservationExpiresAt,
              },
            });

            await tx.inventoryMovement.create({
              data: {
                warehouseId: split.warehouseId,
                variantId: line.variantId,
                sellerId: split.sellerId,
                movementType: InventoryMovementType.RESERVE,
                quantityDelta: -line.quantity,
                beforeAvailable: lockedRow.availableQuantity,
                afterAvailable: lockedRow.availableQuantity - line.quantity,
                referenceType: 'ORDER_CHECKOUT',
                referenceId: parent.orderNumber,
                notes: `Reserved for ${child.childOrderNumber}`,
                actorId: userId,
              },
            });
          }

          await tx.orderStatusHistory.create({
            data: {
              parentOrderId: parent.id,
              fulfillmentOrderId: child.id,
              toStatus: initialStatus,
              actorId: userId,
              actorRole: 'CUSTOMER',
              notes:
                input.paymentMethod === PaymentMethod.COD
                  ? 'Order placed with Cash on Delivery'
                  : 'Order created awaiting online payment verification',
            },
          });
        }

        if (preview.coupon) {
          await tx.couponUsage.create({
            data: {
              couponId: preview.coupon.id,
              userId,
              orderId: parent.id,
              discountApplied: preview.coupon.discountAmount,
            },
          });
          await tx.coupon.update({
            where: { id: preview.coupon.id },
            data: { usedCount: { increment: 1 } },
          });
        }

        // Clear customer cart atomically
        const cart = await tx.cart.findUnique({ where: { userId } });
        if (cart) {
          await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
          await tx.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
        }

        return tx.order.findUniqueOrThrow({
          where: { id: parent.id },
          include: { fulfillmentOrders: true, items: true, address: true },
        });
      });

      RealtimeBus.publish(`order:${createdOrder.id}`, 'ORDER_STATUS_UPDATED', {
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        status: createdOrder.status,
      });
      RealtimeBus.publish(`user:${userId}`, 'ORDER_STATUS_UPDATED', {
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        status: createdOrder.status,
      });
      RealtimeBus.publish('admin:feed', 'ORDER_STATUS_UPDATED', {
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        status: createdOrder.status,
      });
      for (const split of preview.splits) {
        RealtimeBus.publish(`warehouse:${split.warehouseId}`, 'ORDER_STATUS_UPDATED', {
          orderId: createdOrder.id,
          orderNumber: createdOrder.orderNumber,
          status: createdOrder.status,
          warehouseId: split.warehouseId,
        });
        RealtimeBus.publish(`warehouse:${split.warehouseId}`, 'INVENTORY_UPDATED', {
          warehouseId: split.warehouseId,
          orderNumber: createdOrder.orderNumber,
          reason: 'ORDER_RESERVED',
        });
      }

      await NotificationService.notifyUser({
        userId,
        type: NotificationType.ORDER,
        title: `Order ${createdOrder.orderNumber} Confirmed`,
        body: `Your quick-commerce order (${createdOrder.items.length} items) has been reserved for rapid dark-store packing.`,
        linkUrl: `/account/orders/${createdOrder.id}/tracking`,
        metadata: { orderId: createdOrder.id, orderNumber: createdOrder.orderNumber },
      }).catch(() => null);

      return { order: createdOrder, deduplicated: false };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        const retryOrder = await prisma.order.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
          include: { fulfillmentOrders: true, items: true, address: true },
        });
        if (retryOrder && retryOrder.userId === userId) {
          return { order: retryOrder, deduplicated: true };
        }
      }
      throw err;
    }
  }
}
