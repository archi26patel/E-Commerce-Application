import { notFound } from 'next/navigation';
import { LocationService } from '@/modules/location/location.service';
import { CatalogService } from '@/modules/products/catalog.service';
import { ProductDetailView } from '@/components/storefront/product-detail-view';

export const dynamic = 'force-dynamic';

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const loc = await LocationService.getLocationFromCookieOrDefault();
  const product = await CatalogService.getProductBySlug(
    slug,
    loc.serviceableWarehouseIds,
    loc.etaMinutes
  );

  if (!product) {
    notFound();
  }

  return <ProductDetailView product={product} />;
}
