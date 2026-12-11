'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/shared/status-badge';
import { toast } from '@/components/shared/toast';

export default function SellerWarehousesPage() {
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ['seller', 'warehouses'],
    queryFn: async () => {
      const res = await fetch('/api/sellers/me/warehouses');
      const json = await res.json();
      return json.data?.warehouses ?? [];
    },
  });

  async function toggleWarehouse(warehouseId: string, isActive: boolean) {
    const res = await fetch('/api/sellers/me/warehouses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ warehouseId, isActive }),
    });
    if (res.ok) {
      await queryClient.invalidateQueries({ queryKey: ['seller', 'warehouses'] });
      toast.success(isActive ? 'Dark store linked' : 'Dark store unlinked');
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Dark Store Associations</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(data ?? []).map(
          (wh: {
            id: string;
            code: string;
            name: string;
            city: string;
            pincode: string;
            status: string;
            isAssociated: boolean;
          }) => (
            <Card key={wh.id}>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base">{wh.name}</CardTitle>
                <StatusBadge status={wh.status} />
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-muted-foreground">
                  {wh.city} • PIN {wh.pincode} ({wh.code})
                </p>
                <Button
                  size="sm"
                  variant={wh.isAssociated ? 'outline' : 'default'}
                  onClick={() => void toggleWarehouse(wh.id, !wh.isAssociated)}
                >
                  {wh.isAssociated ? 'Unlink Store' : 'Associate Store'}
                </Button>
              </CardContent>
            </Card>
          )
        )}
      </div>
    </div>
  );
}
