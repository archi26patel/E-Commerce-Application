import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatINR } from '@/utils/format';

export const dynamic = 'force-dynamic';

export default async function DeliveryIncentivesPage() {
  const user = await requirePortalPageAccess(['DELIVERY_PARTNER'], '/delivery/login');
  const data = await DeliveryService.getDashboardData(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Bonus Incentives & Streaks</h1>
        <p className="text-sm text-muted-foreground">
          Complete daily & weekly delivery targets to unlock instant streak bonuses
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {data.incentives.map((inc) => {
          const pct = Math.min(100, Math.round((inc.achievedCount / inc.milestoneTarget) * 100));
          return (
            <Card key={inc.id}>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base">{inc.title}</CardTitle>
                <Badge variant={inc.isUnlocked ? 'default' : 'outline'}>
                  {inc.isUnlocked ? 'UNLOCKED' : inc.periodLabel}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-2xl font-extrabold text-primary">
                  +{formatINR(inc.bonusAmount, false)}
                </p>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>
                      Progress: {inc.achievedCount} / {inc.milestoneTarget} trips
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
