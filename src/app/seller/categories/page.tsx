import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { CatalogService } from '@/modules/products/catalog.service';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function SellerCategoriesPage() {
  await requirePortalPageAccess(['SELLER'], '/seller/login');
  const categories = await CatalogService.listCategories();

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Platform Categories</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => (
          <Card key={cat.id}>
            <CardHeader>
              <CardTitle className="text-base">{cat.name}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Active Marketplace SKUs: <strong>{cat.productCount}</strong>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
