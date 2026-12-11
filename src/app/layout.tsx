import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Providers } from '@/components/shared/providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'QUICKORA — Hyperlocal Quick Commerce Marketplace',
  description:
    'Enterprise multi-vendor Quick Commerce platform for ultra-fast neighborhood delivery across India.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-background font-sans text-foreground antialiased"
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
