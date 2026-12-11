'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EmptyState } from '@/components/shared/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { toast } from '@/components/shared/toast';

interface AddressDTO {
  id: string;
  label: 'HOME' | 'WORK' | 'OTHER';
  recipientName: string;
  phone: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  stateCode: string;
  pincode: string;
  latitude: number;
  longitude: number;
  isDefault: boolean;
}

export default function AddressesPage() {
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [form, setForm] = useState({
    label: 'HOME' as 'HOME' | 'WORK' | 'OTHER',
    recipientName: '',
    phone: '',
    line1: '',
    line2: '',
    landmark: '',
    city: 'Mumbai',
    state: 'Maharashtra',
    stateCode: '27',
    pincode: '400050',
    latitude: 19.0596,
    longitude: 72.8295,
    isDefault: true,
  });

  const { data, isLoading } = useQuery<AddressDTO[]>({
    queryKey: ['customer', 'addresses'],
    queryFn: async () => {
      const res = await fetch('/api/customer/addresses');
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error('Failed to load addresses');
      return json.data.addresses;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/customer/addresses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error?.message ?? 'Failed to add address');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['customer', 'addresses'] });
      toast.success('Address saved');
      setAddOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await fetch(`/api/customer/addresses/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['customer', 'addresses'] });
      toast.info('Address deleted');
      setDeleteId(null);
    },
  });

  const defaultMutation = useMutation({
    mutationFn: async (id: string) => {
      await fetch(`/api/customer/addresses/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isDefault: true }),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['customer', 'addresses'] });
      toast.success('Default delivery address updated');
    },
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">My Addresses</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Saved hyperlocal addresses for instant 10–25 min delivery.
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Address
        </Button>
      </div>

      <div className="mt-6">
        {isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : !data || data.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title="No saved addresses yet"
            description="Add your Home or Work address for one-tap hyperlocal checkout."
            action={<Button onClick={() => setAddOpen(true)}>Add First Address</Button>}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {data.map((addr) => (
              <Card key={addr.id}>
                <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{addr.label}</Badge>
                    {addr.isDefault && <Badge variant="success">Default</Badge>}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteId(addr.id)}
                    aria-label="Delete address"
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </CardHeader>
                <CardContent className="space-y-1 text-sm">
                  <p className="font-bold">{addr.recipientName}</p>
                  <p className="text-muted-foreground">{addr.line1}</p>
                  {addr.line2 && <p className="text-muted-foreground">{addr.line2}</p>}
                  <p className="text-muted-foreground">
                    {addr.city}, {addr.state} - {addr.pincode}
                  </p>
                  <p className="text-xs text-muted-foreground">Phone: {addr.phone}</p>
                  {!addr.isDefault && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="mt-2 px-0 text-primary"
                      onClick={() => void defaultMutation.mutateAsync(addr.id)}
                    >
                      Set as Default
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Delivery Address</DialogTitle>
            <DialogDescription>
              Enter complete Indian address details and PIN code.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void createMutation.mutateAsync();
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Recipient Name</Label>
                <Input
                  value={form.recipientName}
                  onChange={(e) => setForm({ ...form, recipientName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Mobile</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="9876543210"
                  required
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>House / Flat / Building</Label>
              <Input
                value={form.line1}
                onChange={(e) => setForm({ ...form, line1: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label>City</Label>
                <Input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>State</Label>
                <Input
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>PIN Code</Label>
                <Input
                  value={form.pincode}
                  onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                  maxLength={6}
                  required
                />
              </div>
            </div>
            <Button type="submit" className="w-full" isLoading={createMutation.isPending}>
              Save Address
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Delete Saved Address?"
        description="This address will be removed from your saved delivery locations."
        variant="destructive"
        confirmLabel="Delete"
        onConfirm={() => deleteId && void deleteMutation.mutateAsync(deleteId)}
      />
    </div>
  );
}
