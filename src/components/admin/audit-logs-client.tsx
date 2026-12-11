'use client';

import { useState } from 'react';
import { Eye, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatIndianDateTime } from '@/utils/format';

export interface AuditLogRow {
  id: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  actorRole: string | null;
  actorName: string;
  beforeState: unknown;
  afterState: unknown;
  ipAddress: string | null;
  createdAt: string;
}

export function AuditLogsClient({ initialLogs }: { initialLogs: AuditLogRow[] }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<AuditLogRow | null>(null);

  const filtered = initialLogs.filter((l) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      l.action.toLowerCase().includes(q) ||
      l.resourceType.toLowerCase().includes(q) ||
      l.actorName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Immutable Audit Logs</h1>
        <p className="text-sm text-muted-foreground">
          Forensic security & governance ledger capturing before/after JSON snapshots across mutations
        </p>
      </div>

      <Card>
        <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">{filtered.length} Events</CardTitle>
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter action, resource, actor..."
              className="w-64 pl-9"
            />
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Resource</TableHead>
                <TableHead>IP</TableHead>
                <TableHead className="text-right">Snapshot</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatIndianDateTime(l.createdAt)}
                  </TableCell>
                  <TableCell className="text-xs">
                    <p className="font-semibold">{l.actorName}</p>
                    <p className="text-muted-foreground">{l.actorRole ?? 'SYSTEM'}</p>
                  </TableCell>
                  <TableCell className="font-mono text-xs font-semibold">{l.action}</TableCell>
                  <TableCell className="text-xs">
                    {l.resourceType} {l.resourceId ? `(${l.resourceId.slice(0, 8)}...)` : ''}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{l.ipAddress ?? '—'}</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => setSelected(l)}>
                      <Eye className="mr-1 h-3.5 w-3.5" /> Diff
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-mono text-sm">{selected?.action}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2 text-xs">
            <div>
              <p className="mb-1 font-semibold uppercase text-muted-foreground">Before State</p>
              <pre className="max-h-64 overflow-auto rounded-xl bg-muted p-3">
                {JSON.stringify(selected?.beforeState ?? null, null, 2)}
              </pre>
            </div>
            <div>
              <p className="mb-1 font-semibold uppercase text-muted-foreground">After State</p>
              <pre className="max-h-64 overflow-auto rounded-xl bg-muted p-3">
                {JSON.stringify(selected?.afterState ?? null, null, 2)}
              </pre>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
