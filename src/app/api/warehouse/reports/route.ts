import { handleApiError } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requirePermission('report.view');
    const { warehouse, movements } = await WarehouseService.listMovements(actor.id);
    const headers = [
      'Timestamp',
      'Warehouse',
      'SKU',
      'Product',
      'Movement Type',
      'Delta',
      'Before',
      'After',
      'Reference',
      'Notes',
    ];
    const rows = movements.map((m) => [
      m.createdAt,
      warehouse.code,
      m.sku,
      m.productName,
      m.movementType,
      m.quantityDelta,
      m.beforeAvailable,
      m.afterAvailable,
      m.referenceId ?? '',
      m.notes ?? '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    return new Response(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${warehouse.code.toLowerCase()}-movements.csv"`,
      },
    });
  } catch (error) {
    return handleApiError(error, 'GET /api/warehouse/reports');
  }
}
