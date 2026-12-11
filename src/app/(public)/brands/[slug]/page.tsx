import { notFound } from 'next/navigation';
import { CatalogService } from '@/modules/products/catalog.service';
import { CatalogBrowser } from '@/components/storefront/catalog-browser';

export const dynamic = 'force-dynamic';

export default async function BrandListingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [categories, brands] = await Promise.all([
    CatalogService.listCategories(),
    CatalogService.listBrands(),
  ]);
  const brand = brands.find((b) => b.slug === slug);
  if (!brand) notFound();

  return (
    <CatalogBrowser
      title={brand.name}
      subtitle={`Official ${brand.name} catalog stocked at QUICKORA dark stores.`}
      initialBrandSlug={slug}
      categories={categories}
      brands={brands}
    />
  );
}
