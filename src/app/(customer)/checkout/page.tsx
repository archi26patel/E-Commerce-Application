import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { CartService } from '@/modules/cart/cart.service';
import { CustomerService } from '@/modules/customers/customer.service';
import { CheckoutClient } from '@/components/storefront/checkout-client';

export const dynamic = 'force-dynamic';

export default async function CheckoutPage() {
  const user = await requirePortalPageAccess(['CUSTOMER', 'SUPER_ADMIN', 'ADMIN'], '/auth/login');
  const [cart, addresses] = await Promise.all([
    CartService.getHydratedCart(user.id),
    CustomerService.listAddresses(user.id),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Express Checkout</h1>
        <p className="text-sm text-muted-foreground">
          Confirm delivery address, review dark store consignments & complete order
        </p>
      </div>
      <CheckoutClient addresses={addresses} initialCartCount={cart.itemCount} />
    </div>
  );
}
