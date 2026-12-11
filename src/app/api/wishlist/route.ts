import { z } from 'zod';
import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { CustomerService } from '@/modules/customers/customer.service';
import { LocationService } from '@/modules/location/location.service';
import { requireAuth } from '@/modules/rbac/guard';
import { uuidSchema } from '@/schemas/common';

const toggleWishlistSchema = z.object({
  variantId: uuidSchema,
});

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requireAuth();
    const loc = await LocationService.getLocationFromCookieOrDefault();
    const items = await CustomerService.getWishlist(actor.id, loc.serviceableWarehouseIds);
    return ok({ items });
  } catch (error) {
    return handleApiError(error, 'GET /api/wishlist');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireAuth();
    const body = await parseJsonBody(request, toggleWishlistSchema);
    const res = await CustomerService.toggleWishlistItem(actor.id, body.variantId);
    return ok(res);
  } catch (error) {
    return handleApiError(error, 'POST /api/wishlist');
  }
}
