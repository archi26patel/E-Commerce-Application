'use client';

import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { apiRequest } from '@/lib/api-client';
import { toast } from '@/components/shared/toast';

export interface WarehouseStaffRow {
  id: string;
  staffRole: string;
  isActive: boolean;
  fullName: string;
  email: string | null;
  phone: string;
}

export function WarehouseStaffClient({
  warehouseName,
  initialStaff,
  availableUsers,
}: {
  warehouseName: string;
  initialStaff: WarehouseStaffRow[];
  availableUsers: Array<{ id: string; fullName: string; phone: string }>;
}) {
  const [staff, setStaff] = useState(initialStaff);
  const [userId, setUserId] = useState(availableUsers[0]?.id ?? '');
  const [staffRole, setStaffRole] = useState<'MANAGER' | 'SUPERVISOR' | 'PICKER' | 'PACKER'>(
    'PICKER'
  );
  const [saving, setSaving] = useState(false);

  async function assignStaff(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/warehouse/staff', {
        method: 'POST',
        body: JSON.stringify({ userId, staffRole }),
      });
      const fresh = await apiRequest<{ staff: WarehouseStaffRow[] }>('/api/warehouse/staff');
      setStaff(fresh.staff);
      toast.success('Warehouse staff assignment updated');
    } catch (err) {
      toast.error('Assignment failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Dark Store Staff Roster</h1>
        <p className="text-sm text-muted-foreground">{warehouseName}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Assign Staff Role</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={assignStaff} className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>Staff Account</Label>
              <select
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                {availableUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} ({u.phone})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Duty Role</Label>
              <select
                value={staffRole}
                onChange={(e) =>
                  setStaffRole(
                    e.target.value as 'MANAGER' | 'SUPERVISOR' | 'PICKER' | 'PACKER'
                  )
                }
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="MANAGER">MANAGER</option>
                <option value="SUPERVISOR">SUPERVISOR</option>
                <option value="PICKER">PICKER</option>
                <option value="PACKER">PACKER</option>
              </select>
            </div>
            <div className="flex items-end">
              <Button type="submit" isLoading={saving} className="w-full">
                <UserPlus className="mr-1.5 h-4 w-4" /> Save Assignment
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{staff.length} Assigned Staff</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Duty Role</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {staff.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-semibold">{s.fullName}</TableCell>
                  <TableCell className="text-xs">
                    {s.phone} · {s.email ?? '—'}
                  </TableCell>
                  <TableCell className="font-mono text-xs font-semibold">{s.staffRole}</TableCell>
                  <TableCell>
                    <StatusBadge status={s.isActive ? 'ACTIVE' : 'INACTIVE'} />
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
