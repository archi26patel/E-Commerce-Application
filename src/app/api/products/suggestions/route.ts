import { handleApiError, ok } from '@/lib/api-response';
import { LocationService } from '@/modules/location/location.service';
import { CatalogService } from '@/modules/products/catalog.service';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q') ?? '';
    const loc = await LocationService.getLocationFromCookieOrDefault();
    const suggestions = await CatalogService.getSearchSuggestions(q, loc.serviceableWarehouseIds);
    return ok(suggestions);
  } catch (error) {
    return handleApiError(error, 'GET /api/products/suggestions');
  }
}
