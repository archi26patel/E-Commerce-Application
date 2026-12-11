import { CatalogService } from '@/modules/products/catalog.service';
import { CatalogBrowser } from '@/components/storefront/catalog-browser';

export const dynamic = 'force-dynamic';

export default async function ProductsPage() {
  const [categories, brands] = await Promise.all([
    CatalogService.listCategories(),
    CatalogService.listBrands(),
  ]);

  return (
    <CatalogBrowser
      title="All Products"
      subtitle="Live dark-store inventory filtered for your selected delivery neighborhood."
      categories={categories}
      brands={brands}
    />
  );
}
