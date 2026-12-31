import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const tones: Record<Tone, string> = {
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/12 text-warning',
  danger: 'bg-destructive/10 text-destructive',
  info: 'bg-primary/10 text-primary',
  neutral: 'bg-muted text-muted-foreground',
};

export function StatusBadge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={cn('inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium', tones[tone])}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

export const productTone = { active: 'success', draft: 'warning', archived: 'neutral' } as const;
export const variantTone = { active: 'success', disabled: 'warning', discontinued: 'neutral' } as const;
export const orderTone = {
  review: 'danger', preparing: 'warning', shipped: 'info', delivered: 'success', pending: 'neutral', closed: 'neutral', refunded: 'neutral',
} as const;
export const discountTone = { active: 'success', off: 'neutral', expired: 'neutral', usedUp: 'warning' } as const;
export const shopTone = { PUBLISHED: 'success', DRAFT: 'warning', SUSPENDED: 'danger', LEGACY: 'info' } as const;
export const requestTone = { PENDING: 'warning', APPROVED: 'success', REJECTED: 'danger' } as const;
export const emailTone = { PENDING: 'warning', SENT: 'success', FAILED: 'danger' } as const;
