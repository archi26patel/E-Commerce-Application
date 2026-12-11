import Link from 'next/link';
import { Zap } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  href?: string;
  portalLabel?: string;
  className?: string;
}

export function BrandLogo({ href = '/', portalLabel, className }: BrandLogoProps) {
  return (
    <Link href={href} className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <Zap className="h-5 w-5 fill-current" aria-hidden="true" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-lg font-extrabold tracking-tight text-foreground">
          QUICKORA
        </span>
        {portalLabel ? (
          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest text-primary">
            {portalLabel}
          </span>
        ) : (
          <span className="mt-0.5 text-[10px] font-medium tracking-wide text-muted-foreground">
            Minutes Matter
          </span>
        )}
      </span>
    </Link>
  );
}
