'use client';

import axios from 'axios';
import { zodResolver } from '@hookform/resolvers/zod';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import * as z from 'zod';

import { FormActions } from '@/components/form-actions';
import { Section } from '@/components/section';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useMutation } from '@/hooks/use-mutation';

interface Values { name: string; billboardId: string }

export function CategoryForm({ storeId, initialData, billboards }: {
  storeId: string;
  initialData: (Values & { id: string }) | null;
  billboards: { id: string; label: string; imageUrl: string }[];
}) {
  const t = useTranslations('categories');
  const common = useTranslations('common');
  const v = useTranslations('validation');
  const { pending, run } = useMutation();
  const form = useForm<Values>({
    resolver: zodResolver(z.object({
      name: z.string().trim().min(2, v('min', { count: 2 })),
      billboardId: z.string().min(1, v('choose')),
    })),
    defaultValues: { name: initialData?.name ?? '', billboardId: initialData?.billboardId ?? '' },
  });
  const billboardId = useWatch({ control: form.control, name: 'billboardId' });
  const banner = billboards.find((item) => item.id === billboardId);
  const list = `/${storeId}/categories`;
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
            <FormField control={form.control} name="name" render={({ field }) => (
              <FormItem>
                <FormLabel>{t('name')}</FormLabel>
                <FormControl><Input disabled={pending} placeholder={t('namePlaceholder')} {...field} /></FormControl>
                <FormDescription>{t('nameHint')}</FormDescription>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="billboardId" render={({ field }) => (
              <FormItem>
                <FormLabel>{t('banner')}</FormLabel>
                <Select disabled={pending} value={field.value} onValueChange={field.onChange}>
                  <FormControl><SelectTrigger className="w-full"><SelectValue placeholder={t('chooseBanner')} /></SelectTrigger></FormControl>
                  <SelectContent>
                    {billboards.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <FormDescription>{t('bannerHint')}</FormDescription>
                <FormMessage />
              </FormItem>
            )} />
            {banner && (
              <div className="relative aspect-[12/5] overflow-hidden rounded-lg border bg-muted">
                <Image src={banner.imageUrl} alt={banner.label} fill sizes="(max-width: 768px) 100vw, 720px" className="object-cover" />
              </div>
            )}
          </div>
        </Section>
        <FormActions pending={pending} submit={initialData ? common('save') : t('add')} cancelHref={list}
          remove={initialData ? { name: initialData.name, endpoint: `${endpoint}/${initialData.id}`, inUse: t('inUse'), redirectTo: list } : undefined} />
      </form>
    </Form>
  );
}
