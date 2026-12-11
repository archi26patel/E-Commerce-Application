import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function UnauthorizedPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <ShieldAlert className="h-7 w-7" />
      </div>
      <h1 className="mt-4 font-display text-2xl font-bold text-foreground">Access Restricted</h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        Your current role does not have permission to view this portal. Sign in with an authorized
        account or return to the storefront.
      </p>
      <div className="mt-6 flex gap-3">
        <Button asChild>
          <Link href="/">Back to Storefront</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/auth/login">Switch Account</Link>
        </Button>
      </div>
    </main>
  );
}
