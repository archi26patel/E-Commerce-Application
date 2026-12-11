import { CatalogService } from '@/modules/products/catalog.service';
import { CatalogBrowser } from '@/components/storefront/catalog-browser';

export const dynamic = 'force-dynamic';

export default async function OffersPage() {
  const [categories, brands] = await Promise.all([
    CatalogService.listCategories(),
    CatalogService.listBrands(),
  ]);

  return (
    <CatalogBrowser
      title="Offers & Super Savers"
      subtitle="Discounted products and instant savings across verified neighborhood dark stores."
      initialMinDiscount={5}
      categories={categories}
      brands={brands}
    />
  );
}
