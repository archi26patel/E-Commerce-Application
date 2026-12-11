import Link from 'next/link';
import { BadgeCheck } from 'lucide-react';
import { CatalogService } from '@/modules/products/catalog.service';

export const dynamic = 'force-dynamic';

export default async function BrandsPage() {
  const brands = await CatalogService.listBrands();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Featured Brands</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Trusted household brands fulfilled with authentic batch and expiry checks.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {brands.map((b) => (
          <Link
            key={b.id}
            href={`/brands/${b.slug}`}
            className="flex items-center justify-between rounded-2xl border border-border bg-card p-5 transition-all hover:border-primary/50 hover:shadow-sm"
          >
            <div>
              <h2 className="font-display text-base font-bold">{b.name}</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">{b.productCount} products</p>
            </div>
            {b.isVerified && <BadgeCheck className="h-5 w-5 text-primary" />}
          </Link>
        ))}
      </div>
    </div>
  );
}
