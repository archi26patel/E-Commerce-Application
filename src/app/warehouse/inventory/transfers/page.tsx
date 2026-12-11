import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { WarehouseTransfersClient } from '@/components/warehouse/warehouse-transfers-client';

export const dynamic = 'force-dynamic';

export default async function WarehouseTransfersPage() {
  const user = await requirePortalPageAccess(
    ['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'SUPER_ADMIN', 'ADMIN'],
    '/warehouse/login'
  );
  const [transferData, invData] = await Promise.all([
    WarehouseService.listTransfers(user.id),
    WarehouseService.listWarehouseInventory(user.id),
  ]);

  return (
    <WarehouseTransfersClient
      currentWarehouseId={transferData.warehouse.id}
      otherWarehouses={transferData.otherWarehouses}
      inventoryOptions={invData.inventory.map((i) => ({
        variantId: i.variantId,
        sellerId: i.sellerId,
        sku: i.sku,
        productName: i.productName,
        availableQuantity: i.availableQuantity,
      }))}
      initialTransfers={transferData.transfers}
    />
  );
}
