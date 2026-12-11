import { created, handleApiError, parseJsonBody } from '@/lib/api-response';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { deliveryRegisterSchema } from '@/schemas/delivery';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request, deliveryRegisterSchema);
    const result = await DeliveryService.registerPartner(body);
    return created(result);
  } catch (error) {
    return handleApiError(error, 'POST /api/delivery/register');
  }
}
