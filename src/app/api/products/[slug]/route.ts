import { handleApiError, ok } from '@/lib/api-response';
import { NotFoundError } from '@/lib/errors';
import { LocationService } from '@/modules/location/location.service';
import { CatalogService } from '@/modules/products/catalog.service';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const loc = await LocationService.getLocationFromCookieOrDefault();
    const product = await CatalogService.getProductBySlug(
      slug,
      loc.serviceableWarehouseIds,
      loc.etaMinutes
    );
    if (!product) {
      throw new NotFoundError('Product not found');
    }
    return ok({ product });
  } catch (error) {
    return handleApiError(error, 'GET /api/products/[slug]');
  }
}
