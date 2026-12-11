import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { CustomerService } from '@/modules/customers/customer.service';
import { requireAuth } from '@/modules/rbac/guard';
import { addressInputSchema } from '@/schemas/storefront';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireAuth();
    const { id } = await context.params;
    const body = await parseJsonBody(request, addressInputSchema.partial());
    const address = await CustomerService.updateAddress(actor.id, id, body);
    return ok({ address });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/customer/addresses/[id]');
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireAuth();
    const { id } = await context.params;
    const res = await CustomerService.deleteAddress(actor.id, id);
    return ok(res);
  } catch (error) {
    return handleApiError(error, 'DELETE /api/customer/addresses/[id]');
  }
}
