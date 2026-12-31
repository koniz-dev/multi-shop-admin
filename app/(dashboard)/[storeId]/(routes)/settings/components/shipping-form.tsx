'use client';

import axios from 'axios';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useMutation } from '@/hooks/use-mutation';
import { fromCents, moneyPattern, toCents } from '@/lib/money';

export function ShippingForm({ storeId, fee, freeFrom }: { storeId: string; fee: number; freeFrom: number | null }) {
  const t = useTranslations('shipping');
  const common = useTranslations('common');
  const v = useTranslations('validation');
  const { pending, run } = useMutation();
  const form = useForm({
    resolver: zodResolver(z.object({
      fee: z.string().trim().regex(moneyPattern, v('price')),
      freeFrom: z.string().trim().refine((value) => !value || (moneyPattern.test(value) && toCents(value) > 0), v('price')),
    })),
    defaultValues: { fee: fromCents(fee), freeFrom: freeFrom ? fromCents(freeFrom) : '' },
  });

  return (
    <Section title={t('title')} description={t('description')}>
      <Form {...form}>
        <form noValidate className="space-y-5" onSubmit={form.handleSubmit((data) => run(
          () => axios.patch(`/api/stores/${storeId}/shipping`, {
            shippingFee: toCents(data.fee), freeShippingFrom: data.freeFrom ? toCents(data.freeFrom) : null,
          }), { success: common('saved') },
        ))}>
          <div className="grid items-start gap-5 sm:grid-cols-2">
            <FormField control={form.control} name="fee" render={({ field }) => (
              <FormItem>
                <FormLabel>{t('fee')}</FormLabel>
                <FormControl><Input disabled={pending} inputMode="decimal" {...field} /></FormControl>
                <FormDescription>{t('feeHint')}</FormDescription>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="freeFrom" render={({ field }) => (
              <FormItem>
                <FormLabel>{t('freeFrom')}</FormLabel>
                <FormControl><Input disabled={pending} inputMode="decimal" placeholder="100.00" {...field} /></FormControl>
                <FormDescription>{t('freeFromHint')}</FormDescription>
                <FormMessage />
              </FormItem>
            )} />
          </div>
          <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" />}{common('save')}</Button>
        </form>
      </Form>
    </Section>
  );
}
