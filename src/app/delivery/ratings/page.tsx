import { Star } from 'lucide-react';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function DeliveryRatingsPage() {
  const user = await requirePortalPageAccess(['DELIVERY_PARTNER'], '/delivery/login');
  const data = await DeliveryService.getDashboardData(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Partner Ratings & SLA</h1>
        <p className="text-sm text-muted-foreground">Customer feedback and on-time performance</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Star className="h-5 w-5 text-amber-500" /> Overall Score:{' '}
            {data.partner.ratingAvg.toFixed(2)} / 5.00
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Completed Deliveries: <strong>{data.partner.completedDeliveries}</strong> · Zero-breach
          15-minute dark store handover record.
        </CardContent>
      </Card>
    </div>
  );
}
