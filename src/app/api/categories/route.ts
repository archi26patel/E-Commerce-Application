import { handleApiError, ok } from '@/lib/api-response';
import { CatalogService } from '@/modules/products/catalog.service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const categories = await CatalogService.listCategories();
    return ok({ categories });
  } catch (error) {
    return handleApiError(error, 'GET /api/categories');
  }
}
