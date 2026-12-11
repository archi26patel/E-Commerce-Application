'use client';

import { useState } from 'react';
import { Plus, Save, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { adminRequest } from './admin-api';
import { toast } from '@/components/shared/toast';

export interface RoleMatrixRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  userCount: number;
  permissions: string[];
}

export interface PermissionRow {
  id: string;
  code: string;
  module: string;
  description: string | null;
}

export function RolesClient({
  initialRoles,
  permissions,
}: {
  initialRoles: RoleMatrixRow[];
  permissions: PermissionRow[];
}) {
  const [roles, setRoles] = useState(initialRoles);
  const [selectedRoleId, setSelectedRoleId] = useState(initialRoles[0]?.id ?? '');
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0];

  function togglePermission(permCode: string) {
    if (!selectedRole) return;
    setRoles((prev) =>
      prev.map((r) => {
        if (r.id !== selectedRole.id) return r;
        const has = r.permissions.includes(permCode);
        return {
          ...r,
          permissions: has
            ? r.permissions.filter((p) => p !== permCode)
            : [...r.permissions, permCode],
        };
      })
    );
  }

  async function savePermissions() {
    if (!selectedRole) return;
    setSaving(true);
    try {
      await adminRequest('/api/admin/roles', {
        method: 'PATCH',
        body: JSON.stringify({
          roleId: selectedRole.id,
          permissionCodes: selectedRole.permissions,
        }),
      });
      toast.success(`Permissions updated for ${selectedRole.code}`);
    } catch (err) {
      toast.error('Failed to save permissions', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function createCustomRole(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await adminRequest('/api/admin/roles', {
        method: 'POST',
        body: JSON.stringify({
          code: newCode.toUpperCase().replace(/[^A-Z0-9_]/g, '_'),
          name: newName,
          permissionCodes: ['report.view'],
        }),
      });
      const fresh = await adminRequest<{ roles: RoleMatrixRow[] }>('/api/admin/roles');
      setRoles(fresh.roles);
      setNewCode('');
      setNewName('');
      toast.success('Custom role created');
    } catch (err) {
      toast.error('Could not create role', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const modules = Array.from(new Set(permissions.map((p) => p.module)));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Roles & Permission Matrix</h1>
        <p className="text-sm text-muted-foreground">
          Manage granular backend authorization permissions (SUPER_ADMIN protected from losing role.manage)
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Platform Roles</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {roles.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRoleId(r.id)}
                  className={`flex w-full items-center justify-between rounded-xl border p-3 text-left text-sm transition-colors ${
                    r.id === selectedRole?.id
                      ? 'border-primary bg-accent/60'
                      : 'border-border hover:bg-muted'
                  }`}
                >
                  <div>
                    <p className="font-semibold">{r.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {r.code} · {r.userCount} users
                    </p>
                  </div>
                  <Badge variant="outline">{r.permissions.length}</Badge>
                </button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Create Custom Role</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={createCustomRole} className="space-y-3">
                <div className="space-y-1">
                  <Label>Role Code</Label>
                  <Input
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    placeholder="FINANCE_AUDITOR"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Display Name</Label>
                  <Input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Finance Auditor"
                    required
                  />
                </div>
                <Button type="submit" size="sm" isLoading={saving} className="w-full">
                  <Plus className="mr-1 h-4 w-4" /> Create Role
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Permissions for {selectedRole?.name} ({selectedRole?.code})
            </CardTitle>
            <Button size="sm" onClick={savePermissions} isLoading={saving}>
              <Save className="mr-1.5 h-4 w-4" /> Save Matrix
            </Button>
          </CardHeader>
          <CardContent className="space-y-5">
            {modules.map((mod) => (
              <div key={mod} className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {mod}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {permissions
                    .filter((p) => p.module === mod)
                    .map((p) => {
                      const checked = selectedRole?.permissions.includes(p.code) ?? false;
                      return (
                        <label
                          key={p.id}
                          className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border p-2.5 text-xs hover:bg-muted/50"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePermission(p.code)}
                            className="mt-0.5 h-4 w-4 rounded accent-primary"
                          />
                          <div>
                            <p className="font-mono font-semibold text-foreground">{p.code}</p>
                            {p.description && (
                              <p className="text-muted-foreground">{p.description}</p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
