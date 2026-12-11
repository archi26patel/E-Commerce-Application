import Link from 'next/link';
import { ArrowRight, Clock, ShieldCheck, Sparkles, Tag, Truck, Zap } from 'lucide-react';
import { LocationService } from '@/modules/location/location.service';
import { CatalogService } from '@/modules/products/catalog.service';
import { ProductCard } from '@/components/storefront/product-card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const location = await LocationService.getLocationFromCookieOrDefault();
  const home = await CatalogService.getHomepageData(
    location.serviceableWarehouseIds,
    location.etaMinutes
  );

  const heroCampaign = home.campaigns[0];

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 p-7 text-white shadow-md sm:p-12">
        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[1.35fr_0.85fr]">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold backdrop-blur">
              <Zap className="h-3.5 w-3.5 text-amber-300" />
              {location.etaMinutes
                ? `Delivering to ${location.label} in ~${location.etaMinutes} mins`
                : 'Select your neighborhood dark store'}
            </div>
            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight sm:text-5xl">
              {heroCampaign?.title ?? 'Farm-Fresh Produce & Essentials in Minutes.'}
            </h1>
            <p className="mt-3 max-w-xl text-sm text-emerald-100 sm:text-base">
              {heroCampaign?.subtitle ??
                'Multi-vendor neighborhood quick commerce with verified local sellers, live dark store stock, and GST-compliant invoicing.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg" variant="secondary">
                <Link href={heroCampaign?.targetUrl ?? '/products'}>
                  Shop Now <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-white/30 bg-white/10 text-white hover:bg-white/20"
              >
                <Link href="/offers">View Offers &amp; Coupons</Link>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-2xl bg-white/10 p-4 backdrop-blur">
              <Clock className="h-5 w-5 text-amber-300" />
              <p className="mt-2 font-bold">10–25 Min Delivery</p>
              <p className="mt-0.5 text-emerald-100/80">Hyperlocal dark stores near you</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-4 backdrop-blur">
              <ShieldCheck className="h-5 w-5 text-emerald-300" />
              <p className="mt-2 font-bold">Verified Sellers</p>
              <p className="mt-0.5 text-emerald-100/80">GST &amp; KYC audited vendors</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-4 backdrop-blur">
              <Tag className="h-5 w-5 text-amber-300" />
              <p className="mt-2 font-bold">Daily Saver Deals</p>
              <p className="mt-0.5 text-emerald-100/80">Use QUICK50 for ₹50 off</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-4 backdrop-blur">
              <Truck className="h-5 w-5 text-emerald-300" />
              <p className="mt-2 font-bold">OTP Protected Drop</p>
              <p className="mt-0.5 text-emerald-100/80">Live GPS + verified handover</p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Categories */}
      <section>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold sm:text-2xl">Shop by Category</h2>
            <p className="text-xs text-muted-foreground">
              Curated essentials stocked in your nearest dark store
            </p>
          </div>
          <Link href="/categories" className="text-sm font-semibold text-primary hover:underline">
            View All →
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {home.categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/categories/${cat.slug}`}
              className="group flex flex-col items-center rounded-2xl border border-border bg-card p-3.5 text-center transition-all hover:border-primary/50 hover:shadow-sm"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cat.imageUrl ?? '/images/catalog/vegetables.svg'}
                alt={cat.name}
                className="h-20 w-full rounded-xl object-cover"
              />
              <p className="mt-2.5 line-clamp-2 text-xs font-bold text-foreground group-hover:text-primary">
                {cat.name}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Active Coupons Strip */}
      {home.coupons.length > 0 && (
        <section>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold sm:text-2xl">
              Active Bank &amp; Promo Deals
            </h2>
            <Link href="/offers" className="text-sm font-semibold text-primary hover:underline">
              All Offers →
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {home.coupons.map((coupon) => (
              <div
                key={coupon.id}
                className="flex items-center justify-between rounded-2xl border border-dashed border-primary/40 bg-accent/50 p-4"
              >
                <div>
                  <Badge variant="default" className="font-mono">
                    {coupon.code}
                  </Badge>
                  <p className="mt-1.5 text-sm font-bold text-foreground">{coupon.title}</p>
                  <p className="text-xs text-muted-foreground">{coupon.description}</p>
                </div>
                <Sparkles className="h-5 w-5 shrink-0 text-primary" />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Popular Products */}
      <section>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold sm:text-2xl">
              Popular Near {location.city || 'You'}
            </h2>
            <p className="text-xs text-muted-foreground">
              In stock right now for {location.etaMinutes ?? 15}-minute dispatch
            </p>
          </div>
          <Link href="/products" className="text-sm font-semibold text-primary hover:underline">
            Explore Catalog →
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {home.popular.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Special Offers */}
      {home.specialOffers.length > 0 && (
        <section>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold sm:text-2xl">Special Value Offers</h2>
              <p className="text-xs text-muted-foreground">
                Top price drops across verified sellers
              </p>
            </div>
            <Link href="/offers" className="text-sm font-semibold text-primary hover:underline">
              See All Deals →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {home.specialOffers.slice(0, 4).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Recommended & Best Sellers */}
      {home.recommended.length > 0 && (
        <section>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold sm:text-2xl">
              Top Rated &amp; Recommended
            </h2>
            <Link
              href="/products?sort=rating"
              className="text-sm font-semibold text-primary hover:underline"
            >
              View Top Rated →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {home.recommended.slice(0, 4).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
