'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, FileText, ShieldAlert, XCircle } from 'lucide-react';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { adminRequest } from './admin-api';
import { toast } from '@/components/shared/toast';

export interface SellerDetailData {
  id: string;
  sellerCode: string;
  storeName: string;
  gstin: string | null;
  stateCode: string;
  status: string;
  kycStatus: string;
  businessProfile: {
    legalName: string;
    tradeName: string;
    businessType: string;
    gstin: string | null;
    panMasked: string | null;
    fssaiNumber: string | null;
    pickupAddress: string;
    stateCode: string;
    pincode: string;
  } | null;
  kycDocuments: Array<{
    id: string;
    docType: string;
    fileKey: string;
    fileName: string;
    status: string;
    rejectionReason: string | null;
  }>;
  bankAccounts: Array<{
    id: string;
    accountHolderName: string;
    accountNumberMasked: string;
    ifscCode: string;
    bankName: string;
    isVerified: boolean;
  }>;
}

export function SellerKycClient({ seller: initial }: { seller: SellerDetailData }) {
  const router = useRouter();
  const [seller, setSeller] = useState(initial);
  const [remarks, setRemarks] = useState('Verified GSTIN, PAN, and bank details against records.');
  const [busy, setBusy] = useState(false);

  async function handleKycDecision(decision: 'APPROVE' | 'REJECT') {
    setBusy(true);
    try {
      const res = await adminRequest<{ seller: { status: string; kycStatus: string } }>(
        `/api/admin/sellers/${seller.id}/kyc`,
        {
          method: 'POST',
          body: JSON.stringify({ decision, remarks }),
        }
      );
      setSeller((prev) => ({
        ...prev,
        status: res.seller.status,
        kycStatus: res.seller.kycStatus,
        kycDocuments: prev.kycDocuments.map((d) => ({
          ...d,
          status: decision === 'APPROVE' ? 'APPROVED' : 'REJECTED',
          rejectionReason: decision === 'REJECT' ? remarks : null,
        })),
      }));
      toast.success(decision === 'APPROVE' ? 'Seller KYC Approved & Activated' : 'Seller KYC Rejected');
      router.refresh();
    } catch (err) {
      toast.error('KYC decision failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleSuspend() {
    const nextStatus = seller.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    setBusy(true);
    try {
      const res = await adminRequest<{ seller: { status: string } }>(
        `/api/admin/sellers/${seller.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus, reason: remarks }),
        }
      );
      setSeller((prev) => ({ ...prev, status: res.seller.status }));
      toast.success(`Seller marked ${res.seller.status}`);
      router.refresh();
    } catch (err) {
      toast.error('Status update failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">{seller.storeName}</h1>
          <p className="font-mono text-xs text-muted-foreground">
            {seller.sellerCode} · GSTIN: {seller.gstin ?? 'Pending'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={seller.status} />
          <StatusBadge status={seller.kycStatus} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Business & Masked Bank Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {seller.businessProfile ? (
              <>
                <p><strong>Legal Name:</strong> {seller.businessProfile.legalName}</p>
                <p><strong>Trade Name:</strong> {seller.businessProfile.tradeName}</p>
                <p><strong>PAN (Masked):</strong> <span className="font-mono">{seller.businessProfile.panMasked ?? '—'}</span></p>
                <p><strong>Pickup Address:</strong> {seller.businessProfile.pickupAddress} ({seller.businessProfile.pincode})</p>
              </>
            ) : (
              <p className="text-muted-foreground">Business onboarding not completed yet.</p>
            )}
            <div className="pt-3 border-t border-border">
              <p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Bank Accounts</p>
              {seller.bankAccounts.length === 0 ? (
                <p className="text-xs text-muted-foreground">No bank account added.</p>
              ) : (
                seller.bankAccounts.map((b) => (
                  <div key={b.id} className="rounded-lg bg-muted/40 p-2.5 text-xs">
                    <p className="font-semibold">{b.bankName} · {b.ifscCode}</p>
                    <p className="font-mono">{b.accountNumberMasked} ({b.accountHolderName})</p>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Submitted KYC Documents</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {seller.kycDocuments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No KYC documents uploaded yet.</p>
            ) : (
              seller.kycDocuments.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between rounded-xl border border-border p-3"
                >
                  <div className="flex items-center gap-2.5 text-sm">
                    <FileText className="h-4 w-4 text-primary" />
                    <div>
                      <p className="font-semibold">{doc.docType}</p>
                      <p className="text-xs text-muted-foreground">{doc.fileName}</p>
                    </div>
                  </div>
                  <StatusBadge status={doc.status} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">KYC Verification & Governance Decision</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-muted-foreground">
              Verification Remarks / Audit Reason
            </label>
            <Textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={3}
              placeholder="Provide mandatory review notes or suspension reason..."
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              disabled={busy || remarks.trim().length < 5}
              isLoading={busy}
              onClick={() => handleKycDecision('APPROVE')}
            >
              <CheckCircle2 className="mr-1.5 h-4 w-4" /> Approve KYC & Activate
            </Button>
            <Button
              variant="destructive"
              disabled={busy || remarks.trim().length < 5}
              onClick={() => handleKycDecision('REJECT')}
            >
              <XCircle className="mr-1.5 h-4 w-4" /> Reject KYC
            </Button>
            <Button
              variant="outline"
              disabled={busy || remarks.trim().length < 5}
              onClick={handleToggleSuspend}
            >
              <ShieldAlert className="mr-1.5 h-4 w-4" />
              {seller.status === 'SUSPENDED' ? 'Reactivate Seller' : 'Suspend Seller'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
