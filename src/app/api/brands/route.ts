import { handleApiError, ok } from '@/lib/api-response';
import { CatalogService } from '@/modules/products/catalog.service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const brands = await CatalogService.listBrands();
    return ok({ brands });
  } catch (error) {
    return handleApiError(error, 'GET /api/brands');
  }
}
