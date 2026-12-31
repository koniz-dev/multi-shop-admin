'use client';

import axios from 'axios';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import * as z from 'zod';

import { FormActions } from '@/components/form-actions';
import { Section } from '@/components/section';
import { Checkbox } from '@/components/ui/checkbox';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { useMutation } from '@/hooks/use-mutation';
import { fromCents, moneyPattern, toCents } from '@/lib/money';

export function DiscountForm({ storeId, initialData }: {
  storeId: string;
  initialData: {
    id: string; code: string; kind: 'PERCENT' | 'AMOUNT'; value: number; minSubtotal: number | null; maxUses: number | null;
    /** YYYY-MM-DD, or empty. */
    expiresOn: string; active: boolean;
  } | null;
}) {
  const t = useTranslations('discounts');
  const common = useTranslations('common');
  const v = useTranslations('validation');
  const { pending, run } = useMutation();
  const money = z.string().trim().refine((value) => moneyPattern.test(value) && toCents(value) > 0, v('price'));
  const form = useForm({
    resolver: zodResolver(z.object({
      code: z.string().trim().regex(/^[A-Za-z\d_-]{3,30}$/, t('codeInvalid')),
      kind: z.enum(['PERCENT', 'AMOUNT']),
      value: z.string().trim(),
      minSubtotal: money.or(z.literal('')),
      maxUses: z.string().trim().regex(/^([1-9]\d{0,5})?$/, v('wholeNumberFromOne')),
      expiresOn: z.string(),
      active: z.boolean(),
    }).superRefine(({ kind, value }, context) => {
      const ok = kind === 'PERCENT' ? /^([1-9]\d?|100)$/.test(value) : money.safeParse(value).success;
      if (!ok) context.addIssue({ code: 'custom', path: ['value'], message: kind === 'PERCENT' ? t('percentInvalid') : v('price') });
    })),
    defaultValues: {
      code: initialData?.code ?? '',
      kind: initialData?.kind ?? 'PERCENT' as const,
      value: !initialData ? '' : initialData.kind === 'PERCENT' ? String(initialData.value) : fromCents(initialData.value),
      minSubtotal: initialData?.minSubtotal ? fromCents(initialData.minSubtotal) : '',
      maxUses: initialData?.maxUses ? String(initialData.maxUses) : '',
      expiresOn: initialData?.expiresOn ?? '',
      active: initialData?.active ?? true,
    },
  });
  const kind = useWatch({ control: form.control, name: 'kind' });
  const list = `/${storeId}/discounts`;
  const endpoint = `/api${list}`;

  return (
    <Form {...form}>
      <form noValidate className="space-y-6" onSubmit={form.handleSubmit((values) => {
        const data = {
          ...values,
          value: values.kind === 'PERCENT' ? Number(values.value) : toCents(values.value),
          minSubtotal: values.minSubtotal ? toCents(values.minSubtotal) : null,
          maxUses: values.maxUses ? Number(values.maxUses) : null,
          expiresOn: values.expiresOn || null,
        };
        return run(
          () => initialData ? axios.patch(`${endpoint}/${initialData.id}`, data) : axios.post(endpoint, data),
          { success: common('saved'), conflict: t('taken'), redirectTo: list },
        );
      })}>
        <Section title={t('offer')}>
          <div className="grid items-start gap-5 sm:grid-cols-2">
            <FormField control={form.control} name="code" render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>{t('code')}</FormLabel>
                <FormControl><Input disabled={pending} autoComplete="off" placeholder={t('codePlaceholder')} className="max-w-xs font-mono uppercase placeholder:normal-case" {...field} /></FormControl>
                <FormDescription>{t('codeHint')}</FormDescription>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="kind" render={({ field }) => (
              <FormItem>
                <FormLabel>{t('kind')}</FormLabel>
                <FormControl>
                  <NativeSelect disabled={pending} {...field}>
                    <option value="PERCENT">{t('kinds.PERCENT')}</option>
                    <option value="AMOUNT">{t('kinds.AMOUNT')}</option>
                  </NativeSelect>
                </FormControl>
              </FormItem>
            )} />
            <FormField control={form.control} name="value" render={({ field }) => (
              <FormItem>
                <FormLabel>{kind === 'PERCENT' ? t('percent') : t('amount')}</FormLabel>
                <FormControl><Input disabled={pending} inputMode="decimal" placeholder={kind === 'PERCENT' ? '10' : '5.00'} {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
          </div>
        </Section>
        <Section title={t('limits')} description={t('limitsHint')}>
          <div className="grid items-start gap-5 sm:grid-cols-3">
            <FormField control={form.control} name="minSubtotal" render={({ field }) => (
              <FormItem>
                <FormLabel>{t('minSubtotal')}</FormLabel>
                <FormControl><Input disabled={pending} inputMode="decimal" placeholder="50.00" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="maxUses" render={({ field }) => (
              <FormItem>
                <FormLabel>{t('maxUses')}</FormLabel>
                <FormControl><Input disabled={pending} inputMode="numeric" placeholder="100" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="expiresOn" render={({ field }) => (
              <FormItem>
                <FormLabel>{t('lastDay')}</FormLabel>
                <FormControl><Input type="date" disabled={pending} {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
          </div>
        </Section>
        <Section>
          <FormField control={form.control} name="active" render={({ field }) => (
            <FormItem className="flex items-start gap-3">
              <FormControl><Checkbox disabled={pending} checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} /></FormControl>
              <div className="space-y-1"><FormLabel>{t('active')}</FormLabel><FormDescription>{t('activeHint')}</FormDescription></div>
            </FormItem>
          )} />
        </Section>
        <FormActions pending={pending} submit={initialData ? common('save') : t('add')} cancelHref={list}
          remove={initialData ? { name: initialData.code, endpoint: `${endpoint}/${initialData.id}`, inUse: '', redirectTo: list } : undefined} />
      </form>
    </Form>
  );
}
