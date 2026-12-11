import Link from 'next/link';
import { CatalogService } from '@/modules/products/catalog.service';

export const dynamic = 'force-dynamic';

export default async function CategoriesPage() {
  const categories = await CatalogService.listCategories();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">All Categories</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Browse fresh produce, dairy, beverages, pantry staples, and personal care.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={`/categories/${cat.slug}`}
            className="group rounded-2xl border border-border bg-card p-4 transition-all hover:border-primary/50 hover:shadow-md"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cat.imageUrl ?? '/images/catalog/vegetables.svg'}
              alt={cat.name}
              className="h-32 w-full rounded-xl object-cover"
            />
            <h2 className="mt-3 font-display text-base font-bold group-hover:text-primary">
              {cat.name}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{cat.productCount} products</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
