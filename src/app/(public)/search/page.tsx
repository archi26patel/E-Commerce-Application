import { CatalogService } from '@/modules/products/catalog.service';
import { CatalogBrowser } from '@/components/storefront/catalog-browser';

export const dynamic = 'force-dynamic';

export default async function SearchResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = '' } = await searchParams;
  const [categories, brands] = await Promise.all([
    CatalogService.listCategories(),
    CatalogService.listBrands(),
  ]);

  return (
    <CatalogBrowser
      title={q ? `Search results for "${q}"` : 'Search Catalog'}
      subtitle="Matching products, brands, and categories from serviceable dark stores."
      initialQuery={q}
      categories={categories}
      brands={brands}
    />
  );
}
