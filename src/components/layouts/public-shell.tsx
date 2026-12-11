'use client';

import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, LogOut, MapPin, ShoppingBag, User } from 'lucide-react';
import { BrandLogo } from '@/components/shared/brand-logo';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { SearchBar } from '@/components/storefront/search-bar';
import { LocationSelectorModal } from '@/components/storefront/location-selector-modal';
import { CartDrawer } from '@/components/storefront/cart-drawer';
import { useCart } from '@/hooks/use-cart';
import { useUiStore } from '@/stores/ui-store';
import { formatINR } from '@/utils/format';
import { toast } from '@/components/shared/toast';
import type { SessionUser } from '@/types';

interface PublicShellProps {
  children: ReactNode;
}

export function PublicShell({ children }: PublicShellProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const selectedLocation = useUiStore((s) => s.selectedLocation);
  const setSelectedLocation = useUiStore((s) => s.setSelectedLocation);
  const setLocationModalOpen = useUiStore((s) => s.setLocationModalOpen);
  const setCartDrawerOpen = useUiStore((s) => s.setCartDrawerOpen);

  const { cart } = useCart();

  const { data: currentUser } = useQuery<SessionUser | null>({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (!res.ok) return null;
      const json = await res.json();
      return json.success ? (json.data.user as SessionUser) : null;
    },
    retry: false,
  });

  useEffect(() => {
    if (selectedLocation) return;
    void fetch('/api/location/check-serviceability')
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data?.location) {
          setSelectedLocation(json.data.location);
        }
      })
      .catch(() => {});
  }, [selectedLocation, setSelectedLocation]);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    toast.info('Signed out');
    router.refresh();
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <BrandLogo href="/" />
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="hidden items-center gap-2 rounded-xl border border-border bg-muted/50 px-3 py-1.5 text-xs transition-colors hover:border-primary/50 hover:bg-muted sm:inline-flex"
            >
              <MapPin className="h-4 w-4 text-primary" />
              <span className="max-w-[190px] truncate font-semibold">
                {selectedLocation
                  ? `${selectedLocation.label} • ${selectedLocation.etaMinutes ?? 15}m`
                  : 'Select delivery location'}
              </span>
            </button>
          </div>

          <div className="hidden flex-1 justify-center px-2 md:flex">
            <SearchBar />
          </div>

          <nav className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/wishlist"
              prefetch={false}
              aria-label="Wishlist"
              className="hidden h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-muted sm:inline-flex"
            >
              <Heart className="h-4 w-4" />
            </Link>

            {currentUser ? (
              <div className="flex items-center gap-1.5">
                <Link
                  href="/account"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted"
                >
                  <User className="h-4 w-4 text-primary" />
                  <span className="hidden max-w-[110px] truncate sm:inline">
                    {currentUser.fullName.split(' ')[0]}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  aria-label="Sign out"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                href="/auth/login"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
              >
                <User className="h-4 w-4" />
                <span className="hidden sm:inline">Sign In</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-primary px-3.5 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-95"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="tabular-nums">
                {cart && cart.itemCount > 0
                  ? `${cart.itemCount} • ${formatINR(cart.pricing.totalPayable, false)}`
                  : 'Cart'}
              </span>
            </button>
          </nav>
        </div>

        {/* Mobile Location + Search Strip */}
        <div className="border-t border-border/60 bg-card px-4 py-2 md:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-muted/60 px-2.5 py-1.5 text-xs font-semibold"
            >
              <MapPin className="h-3.5 w-3.5 text-primary" />
              <span>{selectedLocation?.pincode ?? 'PIN'}</span>
            </button>
            <div className="min-w-0 flex-1">
              <SearchBar />
            </div>
          </div>
        </div>

        {/* Quick Category Navigation Bar */}
        <div className="border-t border-border/60 bg-card/80">
          <div className="mx-auto flex max-w-7xl items-center gap-5 overflow-x-auto px-4 py-2 text-xs font-medium text-muted-foreground sm:px-6">
            <Link
              href="/categories"
              className="shrink-0 font-semibold text-foreground hover:text-primary"
            >
              All Categories
            </Link>
            <Link
              href="/categories/fresh-vegetables-fruits"
              className="shrink-0 hover:text-primary"
            >
              Fruits &amp; Veg
            </Link>
            <Link href="/categories/dairy-bread-eggs" className="shrink-0 hover:text-primary">
              Dairy &amp; Eggs
            </Link>
            <Link href="/categories/snacks-munchies" className="shrink-0 hover:text-primary">
              Snacks
            </Link>
            <Link href="/categories/cold-drinks-juices" className="shrink-0 hover:text-primary">
              Beverages
            </Link>
            <Link href="/categories/atta-rice-dal" className="shrink-0 hover:text-primary">
              Atta, Rice &amp; Dal
            </Link>
            <Link href="/categories/personal-care" className="shrink-0 hover:text-primary">
              Personal Care
            </Link>
            <Link href="/offers" className="shrink-0 font-semibold text-secondary hover:opacity-80">
              Offers &amp; Coupons
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 pb-20 md:pb-0">{children}</main>

      {/* Mobile Sticky Cart Bar */}
      {cart && cart.itemCount > 0 && (
        <div className="fixed bottom-3 left-4 right-4 z-30 md:hidden">
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground shadow-lg"
          >
            <span>
              {cart.itemCount} item{cart.itemCount > 1 ? 's' : ''} •{' '}
              {formatINR(cart.pricing.totalPayable, false)}
            </span>
            <span>View Basket →</span>
          </button>
        </div>
      )}

      <LocationSelectorModal />
      <CartDrawer />

      <footer className="border-t border-border bg-card py-10 text-sm text-muted-foreground">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div>
            <BrandLogo href="/" />
            <p className="mt-3 text-xs leading-relaxed">
              Hyperlocal multi-vendor quick commerce marketplace across India. Fresh essentials
              delivered from verified neighborhood dark stores.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-foreground">Shop</h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/categories" className="hover:text-primary">
                  All Categories
                </Link>
              </li>
              <li>
                <Link href="/products" className="hover:text-primary">
                  All Products
                </Link>
              </li>
              <li>
                <Link href="/offers" className="hover:text-primary">
                  Offers &amp; Deals
                </Link>
              </li>
              <li>
                <Link href="/brands" className="hover:text-primary">
                  Featured Brands
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="font-semibold text-foreground">Partner Portals</h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/seller/login" className="hover:text-primary">
                  Seller Dashboard
                </Link>
              </li>
              <li>
                <Link href="/warehouse/login" className="hover:text-primary">
                  Dark Store Ops
                </Link>
              </li>
              <li>
                <Link href="/delivery/login" className="hover:text-primary">
                  Delivery Partner
                </Link>
              </li>
              <li>
                <Link href="/support/login" className="hover:text-primary">
                  Customer Support
                </Link>
              </li>
              <li>
                <Link href="/admin/login" className="hover:text-primary">
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="font-semibold text-foreground">Policies &amp; Info</h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/about" className="hover:text-primary">
                  About QUICKORA
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-primary">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/legal/terms" className="hover:text-primary">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/legal/privacy" className="hover:text-primary">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/legal/refund-policy" className="hover:text-primary">
                  Refund Policy
                </Link>
              </li>
              <li>
                <Link href="/legal/delivery-policy" className="hover:text-primary">
                  Delivery Policy
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mx-auto mt-8 max-w-7xl border-t border-border px-4 pt-6 text-xs sm:px-6">
          © {new Date().getFullYear()} QUICKORA Marketplace. Prices in INR (₹) inclusive of
          applicable Indian GST.
        </div>
      </footer>
    </div>
  );
}
