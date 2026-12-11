'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { adminRequest } from './admin-api';
import { toast } from '@/components/shared/toast';

export interface CmsBannerRow {
  id: string;
  title: string;
  subtitle: string | null;
  badgeText: string | null;
  targetUrl: string;
  placement: string;
  sortOrder: number;
  isActive: boolean;
}

export function CmsClient({ initialBanners }: { initialBanners: CmsBannerRow[] }) {
  const [banners, setBanners] = useState(initialBanners);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [badgeText, setBadgeText] = useState('NEW');
  const [targetUrl, setTargetUrl] = useState('/offers');
  const [saving, setSaving] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminRequest<{ banner: CmsBannerRow }>('/api/admin/cms', {
        method: 'POST',
        body: JSON.stringify({
          title,
          subtitle,
          badgeText,
          targetUrl,
          placement: 'HERO',
          sortOrder: banners.length + 1,
          isActive: true,
        }),
      });
      setBanners((prev) => [...prev, res.banner]);
      setTitle('');
      setSubtitle('');
      toast.success('CMS banner created');
    } catch (err) {
      toast.error('Failed to add banner', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleBanner(b: CmsBannerRow) {
    try {
      await adminRequest(`/api/admin/cms/${b.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !b.isActive }),
      });
      setBanners((prev) =>
        prev.map((x) => (x.id === b.id ? { ...x, isActive: !x.isActive } : x))
      );
      toast.success('Banner updated');
    } catch (err) {
      toast.error('Update failed', (err as Error).message);
    }
  }

  async function deleteBanner(id: string) {
    try {
      await adminRequest(`/api/admin/cms/${id}`, { method: 'DELETE' });
      setBanners((prev) => prev.filter((x) => x.id !== id));
      toast.success('Banner deleted');
    } catch (err) {
      toast.error('Delete failed', (err as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Website CMS & Promotional Banners</h1>
        <p className="text-sm text-muted-foreground">
          Manage homepage hero banners and promotional merchandising strips
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add Promotional Banner</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1">
              <Label>Headline</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="10-Min Fresh Fruits"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Subtitle</Label>
              <Input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Up to 25% off farm picks"
              />
            </div>
            <div className="space-y-1">
              <Label>Badge</Label>
              <Input value={badgeText} onChange={(e) => setBadgeText(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Target URL</Label>
              <Input value={targetUrl} onChange={(e) => setTargetUrl(e.target.value)} required />
            </div>
            <div className="flex items-end">
              <Button type="submit" isLoading={saving} className="w-full">
                <Plus className="mr-1 h-4 w-4" /> Publish
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{banners.length} Campaigns</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Placement</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {banners.map((b) => (
                <TableRow key={b.id}>
                  <TableCell>
                    <p className="font-semibold">{b.title}</p>
                    <p className="text-xs text-muted-foreground">{b.subtitle ?? '—'}</p>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{b.placement}</TableCell>
                  <TableCell className="font-mono text-xs">{b.targetUrl}</TableCell>
                  <TableCell>
                    <StatusBadge status={b.isActive ? 'ACTIVE' : 'INACTIVE'} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => toggleBanner(b)}>
                        {b.isActive ? 'Hide' : 'Show'}
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => deleteBanner(b.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
