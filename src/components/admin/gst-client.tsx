'use client';

import { useState } from 'react';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { GstConfigData } from '@/modules/admin/admin-finance.service';
import { adminRequest } from './admin-api';
import { toast } from '@/components/shared/toast';

export function GstClient({ initialConfig }: { initialConfig: GstConfigData }) {
  const [config, setConfig] = useState(initialConfig);
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminRequest<{ config: GstConfigData }>('/api/admin/gst', {
        method: 'PUT',
        body: JSON.stringify(config),
      });
      setConfig(res.config);
      toast.success('GST and invoice settings saved');
    } catch (err) {
      toast.error('Save failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">GST & Tax Invoice Configuration</h1>
        <p className="text-sm text-muted-foreground">
          Configure Indian GSTIN, home state code for CGST/SGST vs IGST split, and sequential invoice prefix
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Legal Tax Entity Settings</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Legal Entity Name</Label>
              <Input
                value={config.platformLegalName}
                onChange={(e) => setConfig({ ...config, platformLegalName: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Platform GSTIN</Label>
              <Input
                value={config.platformGstin}
                onChange={(e) => setConfig({ ...config, platformGstin: e.target.value.toUpperCase() })}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Home State Code (2-digit)</Label>
              <Input
                value={config.platformStateCode}
                onChange={(e) => setConfig({ ...config, platformStateCode: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Tax Invoice Prefix</Label>
              <Input
                value={config.invoicePrefix}
                onChange={(e) => setConfig({ ...config, invoicePrefix: e.target.value.toUpperCase() })}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Default Product GST Fallback (%)</Label>
              <Input
                type="number"
                step="0.5"
                value={config.defaultGstRate}
                onChange={(e) => setConfig({ ...config, defaultGstRate: Number(e.target.value) })}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Marketplace Commission GST (%)</Label>
              <Input
                type="number"
                step="0.5"
                value={config.commissionGstRate}
                onChange={(e) => setConfig({ ...config, commissionGstRate: Number(e.target.value) })}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" isLoading={saving}>
                <Save className="mr-1.5 h-4 w-4" /> Save Tax Configuration
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
