'use client';

import axios from 'axios';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

import { FormActions } from '@/components/form-actions';
import { Section } from '@/components/section';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useMutation } from '@/hooks/use-mutation';

interface Values { name: string; value: string }

const pickerValue = (value: string) => /^#[\da-f]{6}$/i.test(value) ? value : '#000000';

export function ColorForm({ storeId, initialData }: { storeId: string; initialData: (Values & { id: string }) | null }) {
  const t = useTranslations('colors');
  const common = useTranslations('common');
  const v = useTranslations('validation');
  const { pending, run } = useMutation();
  const form = useForm<Values>({
    resolver: zodResolver(z.object({
      name: z.string().trim().min(2, v('min', { count: 2 })),
      value: z.string().trim().regex(/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i, v('hex')),
    })),
    defaultValues: { name: initialData?.name ?? '', value: initialData?.value ?? '' },
  });
  const list = `/${storeId}/colors`;
  const endpoint = `/api${list}`;

  return (
    <Form {...form}>
      <form
        noValidate
        className="space-y-6"
        onSubmit={form.handleSubmit((data) => run(
          () => initialData ? axios.patch(`${endpoint}/${initialData.id}`, data) : axios.post(endpoint, data),
          { success: common('saved'), redirectTo: list },
        ))}
      >
        <Section>
          <div className="grid gap-6 sm:grid-cols-2">
            <FormField control={form.control} name="name" render={({ field }) => (
              <FormItem className="content-start">
                <FormLabel>{t('name')}</FormLabel>
                <FormControl><Input disabled={pending} placeholder={t('namePlaceholder')} {...field} /></FormControl>
                <FormDescription>{t('nameHint')}</FormDescription>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="value" render={({ field }) => (
              <FormItem className="content-start">
                <FormLabel>{t('value')}</FormLabel>
                <div className="flex gap-2">
                  <input type="color" aria-label={t('pick')} disabled={pending} value={pickerValue(field.value)}
                    onChange={(event) => form.setValue('value', event.target.value, { shouldValidate: true, shouldDirty: true })}
                    className="h-9 w-12 shrink-0 cursor-pointer rounded-md border border-input bg-transparent p-1" />
                  <FormControl><Input disabled={pending} placeholder="#1F2937" className="font-mono" {...field} /></FormControl>
                </div>
                <FormMessage />
              </FormItem>
            )} />
          </div>
        </Section>
        <FormActions pending={pending} submit={initialData ? common('save') : t('add')} cancelHref={list}
          remove={initialData ? { name: initialData.name, endpoint: `${endpoint}/${initialData.id}`, inUse: t('inUse'), redirectTo: list } : undefined} />
      </form>
    </Form>
  );
}
