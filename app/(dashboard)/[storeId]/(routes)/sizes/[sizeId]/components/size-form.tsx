'use client';

import axios from 'axios';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

import { FormActions } from '@/components/form-actions';
import { Section } from '@/components/section';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import ImageUpload from '@/components/ui/image-upload';
import { Input } from '@/components/ui/input';
import { useMutation } from '@/hooks/use-mutation';

interface Values { label: string; guideImageUrl: string }

export function SizeForm({ storeId, initialData }: {
  storeId: string;
  initialData: { id: string; label: string; guideImageUrl: string | null } | null;
}) {
  const t = useTranslations('sizes');
  const common = useTranslations('common');
  const v = useTranslations('validation');
  const { pending, run } = useMutation();
  const form = useForm<Values>({
    resolver: zodResolver(z.object({
      label: z.string().trim().min(1, v('required')),
      guideImageUrl: z.string(),
    })),
    defaultValues: { label: initialData?.label ?? '', guideImageUrl: initialData?.guideImageUrl ?? '' },
  });
  const list = `/${storeId}/sizes`;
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
          <div className="space-y-6">
            <FormField control={form.control} name="label" render={({ field }) => (
              <FormItem>
                <FormLabel>{t('label')}</FormLabel>
                <FormControl><Input disabled={pending} placeholder={t('labelPlaceholder')} className="max-w-xs" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="guideImageUrl" render={({ field }) => (
              <FormItem>
                <FormLabel>{t('guideOptional')}</FormLabel>
                <FormControl>
                  <ImageUpload disabled={pending} value={field.value ? [field.value] : []} onChange={field.onChange} onRemove={() => field.onChange('')} />
                </FormControl>
                <FormDescription>{t('guideHint')}</FormDescription>
                <FormMessage />
              </FormItem>
            )} />
          </div>
        </Section>
        <FormActions pending={pending} submit={initialData ? common('save') : t('add')} cancelHref={list}
          remove={initialData ? { name: initialData.label, endpoint: `${endpoint}/${initialData.id}`, inUse: t('inUse'), redirectTo: list } : undefined} />
      </form>
    </Form>
  );
}
