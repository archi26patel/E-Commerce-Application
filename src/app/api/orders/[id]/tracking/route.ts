import { handleApiError, ok } from '@/lib/api-response';
import { requireAuth } from '@/modules/rbac/guard';
import { PostOrderService } from '@/modules/orders/post-order.service';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth();
    const { id } = await context.params;
    const order = await PostOrderService.getCustomerOrderDetail(actor.id, id);
    return ok({
      tracking: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        paymentStatus: order.paymentStatus,
        consignments: order.fulfillmentOrders.map((f) => ({
          id: f.id,
          childOrderNumber: f.childOrderNumber,
          status: f.status,
          warehouseName: f.warehouse.name,
          deliveryOtp: f.deliveryOtp,
          estimatedDeliveryAt: f.estimatedDeliveryAt,
          deliveryPartner: f.deliveryPartner,
        })),
        statusHistory: order.statusHistory,
      },
    });
  } catch (error) {
    return handleApiError(error, 'GET /api/orders/[id]/tracking');
  }
}
