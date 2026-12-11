import { prisma } from '@/lib/prisma';
import { handleApiError, ok } from '@/lib/api-response';
import { requireAuth } from '@/modules/rbac/guard';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requireAuth();
    const orders = await prisma.order.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: 'desc' },
      include: {
        address: true,
        fulfillmentOrders: {
          include: {
            warehouse: { select: { name: true, city: true } },
            seller: { select: { storeName: true } },
          },
        },
        items: true,
      },
    });

    return ok({
      orders: orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        status: o.status,
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        subtotalAmount: Number(o.subtotalAmount),
        discountAmount: Number(o.discountAmount),
        deliveryFee: Number(o.deliveryFee),
        handlingFee: Number(o.handlingFee),
        taxAmount: Number(o.taxAmount),
        totalAmount: Number(o.totalAmount),
        placedAt: o.placedAt.toISOString(),
        itemCount: o.items.reduce((sum, item) => sum + item.quantity, 0),
        address: o.address,
        fulfillmentOrders: o.fulfillmentOrders.map((f) => ({
          id: f.id,
          childOrderNumber: f.childOrderNumber,
          status: f.status,
          warehouseName: f.warehouse.name,
          sellerName: f.seller.storeName,
          totalAmount: Number(f.totalAmount),
        })),
      })),
    });
  } catch (error) {
    return handleApiError(error, 'GET /api/orders');
  }
}
