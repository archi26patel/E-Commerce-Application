'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PackageCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest } from '@/lib/api-client';
import { toast } from '@/components/shared/toast';

export type InventoryActionMode = 'INWARD' | 'OUTWARD' | 'ADJUSTMENT' | 'DAMAGED';

export function WarehouseInventoryActionsClient({
  mode,
  catalogOptions,
  locations,
}: {
  mode: InventoryActionMode;
  catalogOptions: Array<{
    variantId: string;
    sku: string;
    label: string;
    sellerId: string;
    sellerName: string;
  }>;
  locations: Array<{ binCode: string; zone: string }>;
}) {
  const router = useRouter();
  const [selectedVariantId, setSelectedVariantId] = useState(catalogOptions[0]?.variantId ?? '');
  const selectedItem = catalogOptions.find((c) => c.variantId === selectedVariantId);
  const [batchNumber, setBatchNumber] = useState(`BATCH-${Date.now().toString().slice(-5)}`);
  const [expiryDate, setExpiryDate] = useState('');
  const [binCode, setBinCode] = useState(locations[0]?.binCode ?? 'A1-01');
  const [quantity, setQuantity] = useState('10');
  const [adjustmentType, setAdjustmentType] = useState<'CYCLE_COUNT' | 'CORRECTION'>('CYCLE_COUNT');
  const [notes, setNotes] = useState(
    mode === 'DAMAGED' ? 'Damaged during ambient handling' : 'Standard dark store stock log'
  );
  const [saving, setSaving] = useState(false);

  const headings: Record<InventoryActionMode, { title: string; subtitle: string }> = {
    INWARD: {
      title: 'Stock Inward & Batch Receipt (GRN)',
      subtitle: 'Log vendor inward supply with batch number, expiry tracking, and bin placement',
    },
    OUTWARD: {
      title: 'Stock Outward Dispatch',
      subtitle: 'Record non-order outward vendor returns / dispatches with FEFO batch deduction',
    },
    ADJUSTMENT: {
      title: 'Cycle Count & Stock Adjustment',
      subtitle: 'Apply audited +/- stock deltas preventing negative inventory',
    },
    DAMAGED: {
      title: 'Damaged Stock Quarantine',
      subtitle: 'Move unsellable available stock cleanly into the damaged bucket',
    },
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItem) return;
    setSaving(true);
    try {
      if (mode === 'INWARD') {
        await apiRequest('/api/warehouse/inventory/inward', {
          method: 'POST',
          body: JSON.stringify({
            variantId: selectedItem.variantId,
            sellerId: selectedItem.sellerId,
            batchNumber,
            expiryDate: expiryDate || undefined,
            quantity: Number(quantity),
            binCode,
            notes,
          }),
        });
      } else if (mode === 'OUTWARD') {
        await apiRequest('/api/warehouse/inventory/outward', {
          method: 'POST',
          body: JSON.stringify({
            variantId: selectedItem.variantId,
            sellerId: selectedItem.sellerId,
            quantity: Number(quantity),
            notes,
          }),
        });
      } else {
        await apiRequest('/api/warehouse/inventory/adjust', {
          method: 'POST',
          body: JSON.stringify({
            variantId: selectedItem.variantId,
            sellerId: selectedItem.sellerId,
            adjustmentType: mode === 'DAMAGED' ? 'DAMAGED' : adjustmentType,
            quantityDelta: mode === 'DAMAGED' ? -Math.abs(Number(quantity)) : Number(quantity),
            reason: notes,
          }),
        });
      }

      toast.success(`${mode} operation recorded`);
      router.push('/warehouse/inventory');
      router.refresh();
    } catch (err) {
      toast.error('Operation failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">{headings[mode].title}</h1>
        <p className="text-sm text-muted-foreground">{headings[mode].subtitle}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">SKU & Quantity Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <Label>Product Variant (SKU)</Label>
              <select
                value={selectedVariantId}
                onChange={(e) => setSelectedVariantId(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                {catalogOptions.map((opt) => (
                  <option key={opt.variantId} value={opt.variantId}>
                    {opt.label} — {opt.sellerName}
                  </option>
                ))}
              </select>
            </div>

            {mode === 'INWARD' && (
              <>
                <div className="space-y-1">
                  <Label>Batch Number</Label>
                  <Input
                    value={batchNumber}
                    onChange={(e) => setBatchNumber(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Expiry Date (Optional)</Label>
                  <Input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Placement Bin</Label>
                  <select
                    value={binCode}
                    onChange={(e) => setBinCode(e.target.value)}
                    className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  >
                    {locations.map((loc) => (
                      <option key={loc.binCode} value={loc.binCode}>
                        {loc.binCode} ({loc.zone})
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {mode === 'ADJUSTMENT' && (
              <div className="space-y-1">
                <Label>Adjustment Type</Label>
                <select
                  value={adjustmentType}
                  onChange={(e) =>
                    setAdjustmentType(e.target.value as 'CYCLE_COUNT' | 'CORRECTION')
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="CYCLE_COUNT">CYCLE_COUNT</option>
                  <option value="CORRECTION">CORRECTION</option>
                </select>
              </div>
            )}

            <div className="space-y-1">
              <Label>
                {mode === 'ADJUSTMENT' ? 'Quantity Delta (+/-)' : 'Quantity (Positive Units)'}
              </Label>
              <Input
                type="number"
                min={mode === 'ADJUSTMENT' ? undefined : 1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label>Audit Notes / Reason</Label>
              <Textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                required
              />
            </div>

            <div className="sm:col-span-2">
              <Button type="submit" isLoading={saving}>
                <PackageCheck className="mr-1.5 h-4 w-4" /> Record {mode}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
