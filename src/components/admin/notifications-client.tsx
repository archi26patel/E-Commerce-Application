'use client';

import { useState } from 'react';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { NotificationTemplateConfig } from '@/modules/admin/admin-governance.service';
import { adminRequest } from './admin-api';
import { toast } from '@/components/shared/toast';

export function NotificationsClient({
  initialTemplates,
}: {
  initialTemplates: NotificationTemplateConfig[];
}) {
  const [templates, setTemplates] = useState(initialTemplates);
  const [saving, setSaving] = useState(false);

  async function saveAll() {
    setSaving(true);
    try {
      await adminRequest('/api/admin/notifications', {
        method: 'PUT',
        body: JSON.stringify({ templates }),
      });
      toast.success('Notification templates updated');
    } catch (err) {
      toast.error('Save failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Notification Templates</h1>
          <p className="text-sm text-muted-foreground">
            Manage transactional SMS, Email, Push, and In-App notification copy
          </p>
        </div>
        <Button onClick={saveAll} isLoading={saving}>
          <Save className="mr-1.5 h-4 w-4" /> Save Templates
        </Button>
      </div>

      <div className="space-y-4">
        {templates.map((tpl, idx) => (
          <Card key={tpl.key}>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="font-mono text-sm">
                {tpl.key} ({tpl.channel})
              </CardTitle>
              <label className="flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={tpl.enabled}
                  onChange={(e) =>
                    setTemplates((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, enabled: e.target.checked } : x))
                    )
                  }
                />
                Enabled
              </label>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                value={tpl.subject}
                onChange={(e) =>
                  setTemplates((prev) =>
                    prev.map((x, i) => (i === idx ? { ...x, subject: e.target.value } : x))
                  )
                }
              />
              <Textarea
                rows={2}
                value={tpl.body}
                onChange={(e) =>
                  setTemplates((prev) =>
                    prev.map((x, i) => (i === idx ? { ...x, body: e.target.value } : x))
                  )
                }
              />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
