'use client';

import { useState } from 'react';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { SystemConfigData } from '@/modules/admin/admin-governance.service';
import { adminRequest } from './admin-api';
import { toast } from '@/components/shared/toast';

export function SettingsClient({ initialSettings }: { initialSettings: SystemConfigData }) {
  const [settings, setSettings] = useState(initialSettings);
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminRequest<{ settings: SystemConfigData }>('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      setSettings(res.settings);
      toast.success('System settings saved');
    } catch (err) {
      toast.error('Failed to save settings', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Platform System Settings</h1>
        <p className="text-sm text-muted-foreground">
          Control delivery fee rules, COD order ceiling, OTP TTL, and maintenance mode
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Operational Thresholds</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1">
              <Label>Flat Delivery Fee (₹)</Label>
              <Input
                type="number"
                value={settings.deliveryFeeFlat}
                onChange={(e) =>
                  setSettings({ ...settings, deliveryFeeFlat: Number(e.target.value) })
                }
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Free Delivery Threshold (₹)</Label>
              <Input
                type="number"
                value={settings.freeDeliveryThreshold}
                onChange={(e) =>
                  setSettings({ ...settings, freeDeliveryThreshold: Number(e.target.value) })
                }
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Handling Fee (₹)</Label>
              <Input
                type="number"
                value={settings.handlingFee}
                onChange={(e) => setSettings({ ...settings, handlingFee: Number(e.target.value) })}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>COD Max Order Cap (₹)</Label>
              <Input
                type="number"
                value={settings.codMaxOrderAmount}
                onChange={(e) =>
                  setSettings({ ...settings, codMaxOrderAmount: Number(e.target.value) })
                }
                required
              />
            </div>
            <div className="space-y-1">
              <Label>OTP Expiry (Minutes)</Label>
              <Input
                type="number"
                value={settings.otpExpiryMinutes}
                onChange={(e) =>
                  setSettings({ ...settings, otpExpiryMinutes: Number(e.target.value) })
                }
                required
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={settings.maintenanceMode}
                  onChange={(e) =>
                    setSettings({ ...settings, maintenanceMode: e.target.checked })
                  }
                />
                Enable Storefront Maintenance Mode
              </label>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <Button type="submit" isLoading={saving}>
                <Save className="mr-1.5 h-4 w-4" /> Save Platform Settings
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
