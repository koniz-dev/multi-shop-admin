import type { Discount } from '@prisma/client';
import { z } from 'zod';

import type { DiscountTerms } from '@/lib/pricing';

export const discountCode = z.string().trim().toUpperCase().regex(/^[A-Z\d_-]{3,30}$/);

export type DiscountStatus = 'active' | 'off' | 'expired' | 'usedUp';

export function discountStatus(discount: Pick<Discount, 'active' | 'expiresAt' | 'maxUses' | 'used'>): DiscountStatus {
  if (!discount.active) return 'off';
  if (discount.expiresAt && discount.expiresAt.getTime() <= Date.now()) return 'expired';
  return discount.maxUses !== null && discount.used >= discount.maxUses ? 'usedUp' : 'active';
}

export const discountTerms = ({ code, kind, value, minSubtotal }: Discount): DiscountTerms => ({ code, kind, value, minSubtotal });

const cents = z.number().int().min(1).max(99_999_999);
export const discountInput = z.object({
  code: discountCode,
  kind: z.enum(['PERCENT', 'AMOUNT']),
  value: cents,
  minSubtotal: cents.nullable(),
  maxUses: z.number().int().min(1).max(1_000_000).nullable(),
  /** The last day it works, in the shop's time zone. */
  expiresOn: z.string().date().nullable(),
  active: z.boolean(),
}).refine(({ kind, value }) => kind === 'AMOUNT' || value <= 100)
  // Vietnam has one time zone and no daylight saving.
  .transform(({ expiresOn, ...data }) => ({ ...data, expiresAt: expiresOn ? new Date(`${expiresOn}T23:59:59.999+07:00`) : null }));
