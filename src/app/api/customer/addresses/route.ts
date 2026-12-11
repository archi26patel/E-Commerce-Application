import { created, handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { CustomerService } from '@/modules/customers/customer.service';
import { requireAuth } from '@/modules/rbac/guard';
import { addressInputSchema } from '@/schemas/storefront';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requireAuth();
    const addresses = await CustomerService.listAddresses(actor.id);
    return ok({ addresses });
  } catch (error) {
    return handleApiError(error, 'GET /api/customer/addresses');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireAuth();
    const body = await parseJsonBody(request, addressInputSchema);
    const address = await CustomerService.createAddress(actor.id, body);
    return created({ address });
  } catch (error) {
    return handleApiError(error, 'POST /api/customer/addresses');
  }
}
