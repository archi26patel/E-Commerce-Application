import { notFound } from 'next/navigation';
import { CatalogService } from '@/modules/products/catalog.service';
import { CatalogBrowser } from '@/components/storefront/catalog-browser';

export const dynamic = 'force-dynamic';

export default async function CategoryListingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [categories, brands] = await Promise.all([
    CatalogService.listCategories(),
    CatalogService.listBrands(),
  ]);
  const activeCat = categories.find((c) => c.slug === slug);
  if (!activeCat) notFound();

  return (
    <CatalogBrowser
      title={activeCat.name}
      subtitle={`Freshly stocked ${activeCat.name.toLowerCase()} available for rapid dark-store delivery.`}
      initialCategorySlug={slug}
      categories={categories}
      brands={brands}
    />
  );
}
