import { handleApiError, paginated } from '@/lib/api-response';
import { LocationService } from '@/modules/location/location.service';
import { CatalogService } from '@/modules/products/catalog.service';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const loc = await LocationService.getLocationFromCookieOrDefault();
    const warehouseIdsParam = searchParams.get('warehouseIds');
    const warehouseIds = warehouseIdsParam
      ? warehouseIdsParam.split(',').filter(Boolean)
      : loc.serviceableWarehouseIds;

    const minPrice = searchParams.get('minPrice');
    const maxPrice = searchParams.get('maxPrice');
    const minDiscount = searchParams.get('minDiscount');
    const isVegParam = searchParams.get('isVeg');

    const result = await CatalogService.listProducts({
      warehouseIds,
      etaMinutes: loc.etaMinutes,
      q: searchParams.get('q') ?? undefined,
      categorySlug: searchParams.get('category') ?? undefined,
      brandSlug: searchParams.get('brand') ?? undefined,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      minDiscount: minDiscount ? Number(minDiscount) : undefined,
      isVeg: isVegParam === 'true' ? true : isVegParam === 'false' ? false : undefined,
      inStockOnly: searchParams.get('inStockOnly') === 'true',
      featured: searchParams.get('featured') === 'true' ? true : undefined,
      bestSeller: searchParams.get('bestSeller') === 'true' ? true : undefined,
      sort:
        (searchParams.get('sort') as
          'relevance' | 'price_asc' | 'price_desc' | 'discount' | 'rating' | null) ?? 'relevance',
      page: Number(searchParams.get('page') ?? 1),
      limit: Number(searchParams.get('limit') ?? 20),
    });

    return paginated(result.items, result.meta);
  } catch (error) {
    return handleApiError(error, 'GET /api/products');
  }
}
