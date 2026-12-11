import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { WarehouseFulfillmentClient } from '@/components/warehouse/warehouse-fulfillment-client';

export const dynamic = 'force-dynamic';

export default async function WarehousePickingDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const user = await requirePortalPageAccess(
    ['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'SUPER_ADMIN', 'ADMIN'],
    '/warehouse/login'
  );
  const { orderId } = await params;
  const data = await WarehouseService.getFulfillmentOrderDetail(user.id, orderId);
  return <WarehouseFulfillmentClient order={data.order} />;
}
