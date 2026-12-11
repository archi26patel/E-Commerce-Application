import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { CustomerService } from '@/modules/customers/customer.service';
import { requireAuth } from '@/modules/rbac/guard';
import { updateProfileSchema } from '@/schemas/storefront';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requireAuth();
    const profile = await CustomerService.getProfile(actor.id);
    return ok({ profile });
  } catch (error) {
    return handleApiError(error, 'GET /api/customer/profile');
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireAuth();
    const body = await parseJsonBody(request, updateProfileSchema);
    const profile = await CustomerService.updateProfile(actor.id, body);
    return ok({ profile });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/customer/profile');
  }
}
