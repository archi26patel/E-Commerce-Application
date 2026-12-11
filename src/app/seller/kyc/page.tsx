'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileCheck2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/shared/status-badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/shared/toast';

const DOC_TYPES = [
  { type: 'GST_CERT', label: 'GST Registration Certificate' },
  { type: 'PAN', label: 'Company / Proprietor PAN Card' },
  { type: 'CANCELLED_CHEQUE', label: 'Cancelled Cheque / Bank Proof' },
  { type: 'ADDRESS_PROOF', label: 'Pickup Warehouse Address Proof' },
] as const;

export default function SellerKycPage() {
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState<string | null>(null);
  const [stagedDocs, setStagedDocs] = useState<
    Record<string, { docType: string; fileKey: string; fileName: string; mimeType: string }>
  >({});
  const [submitting, setSubmitting] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['seller', 'me'],
    queryFn: async () => {
      const res = await fetch('/api/sellers/me');
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error('Failed to load KYC status');
      return json.data.profile;
    },
  });

  async function handleFileUpload(docType: string, file: File) {
    setUploading(docType);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('visibility', 'private');
      fd.append('folder', 'seller-kyc');
      const res = await fetch('/api/uploads', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? 'Upload failed');
        return;
      }
      setStagedDocs((prev) => ({
        ...prev,
        [docType]: {
          docType,
          fileKey: json.data.upload.fileKey,
          fileName: json.data.upload.fileName,
          mimeType: json.data.upload.mimeType,
        },
      }));
      toast.success(`${docType} uploaded & ready to submit`);
    } finally {
      setUploading(null);
    }
  }

  async function handleSubmitKyc() {
    const docs = Object.values(stagedDocs);
    if (docs.length === 0) {
      toast.error('Upload at least one document first');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/sellers/me/kyc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documents: docs }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? 'KYC submission failed');
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ['seller', 'me'] });
      setStagedDocs({});
      toast.success('KYC documents submitted for Super Admin review');
    } finally {
      setSubmitting(false);
    }
  }

  if (isLoading) return <Skeleton className="h-80 w-full" />;

  const existingMap = new Map<
    string,
    { fileName: string; status: string; rejectionReason: string | null }
  >(
    (data?.kycDocuments ?? []).map(
      (d: {
        docType: string;
        fileName: string;
        status: string;
        rejectionReason: string | null;
      }) => [d.docType, d]
    )
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Seller KYC Verification</h1>
          <p className="text-sm text-muted-foreground">
            Upload PDF/JPG/PNG verification files (max 5 MB each) for marketplace approval.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={data?.kycStatus ?? 'PENDING'} />
          <Button asChild variant="outline" size="sm">
            <Link href="/seller/kyc/status">Status Tracker</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {DOC_TYPES.map((item) => {
          const existing = existingMap.get(item.type);
          const staged = stagedDocs[item.type];
          return (
            <Card key={item.type}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">{item.label}</CardTitle>
                  {existing && <StatusBadge status={existing.status} />}
                </div>
                {existing?.rejectionReason && (
                  <CardDescription className="text-destructive">
                    Rejected: {existing.rejectionReason}
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                {staged ? (
                  <p className="flex items-center gap-1.5 text-xs font-medium text-primary">
                    <FileCheck2 className="h-4 w-4" /> Staged: {staged.fileName}
                  </p>
                ) : existing ? (
                  <p className="text-xs text-muted-foreground">
                    Submitted file: {existing.fileName}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">Not uploaded yet</p>
                )}

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted">
                  <Upload className="h-3.5 w-3.5" />
                  {uploading === item.type ? 'Uploading...' : 'Choose File'}
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    className="hidden"
                    disabled={uploading === item.type}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleFileUpload(item.type, f);
                    }}
                  />
                </label>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Button
        size="lg"
        onClick={() => void handleSubmitKyc()}
        isLoading={submitting}
        disabled={Object.keys(stagedDocs).length === 0}
      >
        Submit Staged Documents for Admin Review
      </Button>
    </div>
  );
}
