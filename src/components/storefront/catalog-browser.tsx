'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Filter, PackageSearch } from 'lucide-react';
import type { ProductCardDTO } from '@/modules/products/catalog.service';
import { ProductCard } from '@/components/storefront/product-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/shared/empty-state';
import { useUiStore } from '@/stores/ui-store';

interface CatalogBrowserProps {
  title: string;
  subtitle?: string;
  initialCategorySlug?: string;
  initialBrandSlug?: string;
  initialQuery?: string;
  initialMinDiscount?: number;
  categories?: Array<{ id: string; name: string; slug: string }>;
  brands?: Array<{ id: string; name: string; slug: string }>;
}

export function CatalogBrowser({
  title,
  subtitle,
  initialCategorySlug = '',
  initialBrandSlug = '',
  initialQuery = '',
  initialMinDiscount = 0,
  categories = [],
  brands = [],
}: CatalogBrowserProps) {
  const selectedLocation = useUiStore((s) => s.selectedLocation);

  const [category, setCategory] = useState(initialCategorySlug);
  const [brand, setBrand] = useState(initialBrandSlug);
  const [maxPrice, setMaxPrice] = useState('');
  const [minDiscount, setMinDiscount] = useState(
    initialMinDiscount > 0 ? String(initialMinDiscount) : ''
  );
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState('relevance');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const queryParams = new URLSearchParams();
  if (initialQuery) queryParams.set('q', initialQuery);
  if (category) queryParams.set('category', category);
  if (brand) queryParams.set('brand', brand);
  if (maxPrice) queryParams.set('maxPrice', maxPrice);
  if (minDiscount) queryParams.set('minDiscount', minDiscount);
  if (inStockOnly) queryParams.set('inStockOnly', 'true');
  if (sort) queryParams.set('sort', sort);
  if (selectedLocation?.serviceableWarehouseIds.length) {
    queryParams.set('warehouseIds', selectedLocation.serviceableWarehouseIds.join(','));
  }

  const { data, isLoading, isError, refetch } = useQuery<{
    items: ProductCardDTO[];
    total: number;
  }>({
    queryKey: ['catalog', queryParams.toString()],
    queryFn: async () => {
      const res = await fetch(`/api/products?${queryParams.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error('Failed to load products');
      return { items: json.data, total: json.meta?.total ?? json.data.length };
    },
  });

  function resetFilters() {
    setCategory(initialCategorySlug);
    setBrand(initialBrandSlug);
    setMaxPrice('');
    setMinDiscount('');
    setInStockOnly(false);
    setSort('relevance');
  }

  const filterPanel = (
    <div className="space-y-5 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-sm font-bold uppercase tracking-wider">Filters</h2>
        <button
          type="button"
          onClick={resetFilters}
          className="text-xs font-semibold text-primary hover:underline"
        >
          Reset
        </button>
      </div>

      {categories.length > 0 && (
        <div className="space-y-1.5">
          <Label htmlFor="filter-cat">Category</Label>
          <select
            id="filter-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {brands.length > 0 && (
        <div className="space-y-1.5">
          <Label htmlFor="filter-brand">Brand</Label>
          <select
            id="filter-brand"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
          >
            <option value="">All Brands</option>
            {brands.map((b) => (
              <option key={b.id} value={b.slug}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="filter-max-price">Max Price (₹)</Label>
        <Input
          id="filter-max-price"
          type="number"
          min={0}
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          placeholder="e.g. 300"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="filter-discount">Minimum Discount (%)</Label>
        <select
          id="filter-discount"
          value={minDiscount}
          onChange={(e) => setMinDiscount(e.target.value)}
          className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
        >
          <option value="">Any Discount</option>
          <option value="10">10% or more</option>
          <option value="20">20% or more</option>
        </select>
      </div>

      <label className="flex cursor-pointer items-center gap-2.5 text-sm">
        <input
          type="checkbox"
          checked={inStockOnly}
          onChange={(e) => setInStockOnly(e.target.checked)}
          className="h-4 w-4 rounded border-input text-primary"
        />
        <span>In Stock at My Location Only</span>
      </label>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            {title}
          </h1>
          {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="lg:hidden"
            onClick={() => setMobileFiltersOpen((v) => !v)}
          >
            <Filter className="h-4 w-4" />
            Filters
          </Button>
          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="h-9 rounded-xl border border-input bg-card px-3 text-sm font-medium"
          >
            <option value="relevance">Sort: Availability & Relevance</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="discount">Highest Discount</option>
            <option value="rating">Customer Rating</option>
          </select>
        </div>
      </div>

      {mobileFiltersOpen && <div className="mt-4 lg:hidden">{filterPanel}</div>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">{filterPanel}</aside>

        <div>
          {isLoading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <Skeleton key={idx} className="h-72 rounded-2xl" />
              ))}
            </div>
          ) : isError ? (
            <EmptyState
              icon={PackageSearch}
              title="Unable to load catalog"
              description="We encountered a temporary error fetching products."
              action={<Button onClick={() => void refetch()}>Retry</Button>}
            />
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              icon={PackageSearch}
              title="No matching products found"
              description="Try clearing filters or switching your delivery location."
              action={<Button onClick={resetFilters}>Reset Filters</Button>}
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
              {data.items.map((prod) => (
                <ProductCard key={prod.id} product={prod} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
