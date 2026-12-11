'use client';

import { create } from 'zustand';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

type ToastVariant = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastState {
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  pushToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, 4000);
  },
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));

export const toast = {
  success: (title: string, description?: string) =>
    useToastStore.getState().pushToast({ title, description, variant: 'success' }),
  error: (title: string, description?: string) =>
    useToastStore.getState().pushToast({ title, description, variant: 'error' }),
  info: (title: string, description?: string) =>
    useToastStore.getState().pushToast({ title, description, variant: 'info' }),
};

export function ToastViewport() {
  const toasts = useToastStore((s) => s.toasts);
  const dismissToast = useToastStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          role="status"
          className={cn(
            'flex items-start gap-3 rounded-xl border bg-card p-3.5 shadow-lg',
            item.variant === 'error' && 'border-destructive/50',
            item.variant === 'success' && 'border-emerald-500/50',
            item.variant === 'info' && 'border-border'
          )}
        >
          {item.variant === 'success' && <CheckCircle2 className="mt-0.5 h-4 w-4 text-primary" />}
          {item.variant === 'error' && <AlertCircle className="mt-0.5 h-4 w-4 text-destructive" />}
          {item.variant === 'info' && <Info className="mt-0.5 h-4 w-4 text-sky-500" />}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">{item.title}</p>
            {item.description && (
              <p className="mt-0.5 text-xs text-muted-foreground">{item.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(item.id)}
            aria-label="Dismiss notification"
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
