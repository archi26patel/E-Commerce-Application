import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requireRole } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { deliveryKycSchema } from '@/schemas/delivery';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const actor = await requireRole(['DELIVERY_PARTNER']);
    const body = await parseJsonBody(request, deliveryKycSchema);
    const partner = await DeliveryService.submitKyc(actor.id, body);
    return ok({ partner });
  } catch (error) {
    return handleApiError(error, 'POST /api/delivery/me/kyc');
  }
}
