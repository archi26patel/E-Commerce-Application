'use client';

import { use, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/components/shared/toast';

export default function SellerProductImagesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState(false);

  async function handleUpload(file: File) {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('visibility', 'public');
      fd.append('folder', 'product-images');
      const upRes = await fetch('/api/uploads', { method: 'POST', body: fd });
      const upJson = await upRes.json();
      if (!upRes.ok || !upJson.success) {
        toast.error(upJson.error?.message ?? 'Upload failed');
        return;
      }
      const patchRes = await fetch(`/api/sellers/me/products/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrl: upJson.data.upload.publicUrl }),
      });
      if (patchRes.ok) {
        await queryClient.invalidateQueries({ queryKey: ['seller', 'products'] });
        toast.success('Primary product image updated');
      }
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Product Image Management</CardTitle>
          <CardDescription>Upload product photography (PNG/JPG/WEBP up to 5 MB).</CardDescription>
        </CardHeader>
        <CardContent>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted">
            <Button asChild variant="outline" disabled={uploading}>
              <span>{uploading ? 'Uploading...' : 'Select Image'}</span>
            </Button>
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.svg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleUpload(f);
              }}
            />
          </label>
        </CardContent>
      </Card>
    </div>
  );
}
