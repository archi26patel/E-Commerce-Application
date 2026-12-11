'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileCheck2, UploadCloud } from 'lucide-react';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiRequest } from '@/lib/api-client';
import { toast } from '@/components/shared/toast';

export function DeliveryKycClient({
  kycStatus,
  vehicleNumber,
  licenseNumber,
  upiId,
  documents,
}: {
  kycStatus: string;
  vehicleNumber: string | null;
  licenseNumber: string | null;
  upiId: string | null;
  documents: Array<{ id: string; docType: string; fileName: string; status: string }>;
}) {
  const router = useRouter();
  const [docType, setDocType] = useState<'DRIVING_LICENSE' | 'VEHICLE_RC' | 'AADHAAR' | 'PAN'>(
    'DRIVING_LICENSE'
  );
  const [fileName, setFileName] = useState('driving-license-front.png');
  const [vNumber, setVNumber] = useState(vehicleNumber ?? '');
  const [lNumber, setLNumber] = useState(licenseNumber ?? '');
  const [upi, setUpi] = useState(upiId ?? '');
  const [busy, setBusy] = useState(false);

  async function submitKyc(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/delivery/me/kyc', {
        method: 'POST',
        body: JSON.stringify({
          vehicleNumber: vNumber,
          licenseNumber: lNumber,
          upiId: upi,
          documents: [
            {
              docType,
              fileKey: `delivery-kyc/${docType.toLowerCase()}-${Date.now()}.png`,
              fileName,
              mimeType: 'image/png',
            },
          ],
        }),
      });
      toast.success('KYC documents submitted for verification');
      router.refresh();
    } catch (err) {
      toast.error('KYC submission failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Partner KYC Verification</h1>
          <p className="text-sm text-muted-foreground">
            Upload Driving License, RC, Aadhaar & PAN to unlock Online Duty status
          </p>
        </div>
        <StatusBadge status={kycStatus} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Submit Verification Document</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submitKyc} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Document Type</Label>
              <select
                value={docType}
                onChange={(e) =>
                  setDocType(
                    e.target.value as 'DRIVING_LICENSE' | 'VEHICLE_RC' | 'AADHAAR' | 'PAN'
                  )
                }
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="DRIVING_LICENSE">Driving License</option>
                <option value="VEHICLE_RC">Vehicle RC</option>
                <option value="AADHAAR">Aadhaar Card</option>
                <option value="PAN">PAN Card</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>Document File Reference</Label>
              <Input value={fileName} onChange={(e) => setFileName(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Vehicle Number</Label>
              <Input value={vNumber} onChange={(e) => setVNumber(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>License Number</Label>
              <Input value={lNumber} onChange={(e) => setLNumber(e.target.value)} required />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>UPI ID for Instant Payouts</Label>
              <Input value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="rider@upi" />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" isLoading={busy}>
                <UploadCloud className="mr-1.5 h-4 w-4" /> Submit KYC for Approval
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Uploaded Documents ({documents.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {documents.length === 0 ? (
            <p className="text-sm text-muted-foreground">No documents uploaded yet.</p>
          ) : (
            documents.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded-xl border border-border p-3"
              >
                <div className="flex items-center gap-2 text-sm">
                  <FileCheck2 className="h-4 w-4 text-primary" />
                  <span className="font-semibold">{d.docType}</span>
                  <span className="text-xs text-muted-foreground">({d.fileName})</span>
                </div>
                <StatusBadge status={d.status} />
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
