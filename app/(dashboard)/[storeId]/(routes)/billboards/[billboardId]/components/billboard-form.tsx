'use client';

import axios from 'axios';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import * as z from 'zod';

import { FormActions } from '@/components/form-actions';
import { Section } from '@/components/section';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import ImageUpload from '@/components/ui/image-upload';
import { Input } from '@/components/ui/input';
import { useMutation } from '@/hooks/use-mutation';

interface Values { label: string; imageUrl: string }

export function BillboardForm({ storeId, initialData }: { storeId: string; initialData: (Values & { id: string }) | null }) {
  const t = useTranslations('billboards');
  const common = useTranslations('common');
  const v = useTranslations('validation');
  const { pending, run } = useMutation();
  const form = useForm<Values>({
    resolver: zodResolver(z.object({
      label: z.string().trim().min(1, v('required')),
      imageUrl: z.string().min(1, v('image')),
    })),
    defaultValues: { label: initialData?.label ?? '', imageUrl: initialData?.imageUrl ?? '' },
  });
  const [label, imageUrl] = useWatch({ control: form.control, name: ['label', 'imageUrl'] });
  const list = `/${storeId}/billboards`;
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
            <FormField control={form.control} name="imageUrl" render={({ field }) => (
              <FormItem>
                <FormLabel>{t('image')}</FormLabel>
                <FormControl>
                  <ImageUpload wide disabled={pending} value={field.value ? [field.value] : []} onChange={field.onChange} onRemove={() => field.onChange('')} />
                </FormControl>
                <FormDescription>{t('imageHint')}</FormDescription>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="label" render={({ field }) => (
              <FormItem>
                <FormLabel>{t('label')}</FormLabel>
                <FormControl><Input disabled={pending} placeholder={t('labelPlaceholder')} {...field} /></FormControl>
                <FormDescription>{t('labelHint')}</FormDescription>
                <FormMessage />
              </FormItem>
            )} />
          </div>
        </Section>
        {imageUrl && (
          <Section title={common('preview')}>
            <div className="relative flex aspect-[12/5] items-end overflow-hidden rounded-lg bg-cover bg-center" style={{ backgroundImage: `url(${JSON.stringify(imageUrl)})` }}>
              <p className="w-full bg-linear-to-t from-black/70 to-transparent p-5 pt-14 text-xl font-semibold text-white sm:text-2xl">{label}</p>
            </div>
          </Section>
        )}
        <FormActions pending={pending} submit={initialData ? common('save') : t('add')} cancelHref={list}
          remove={initialData ? { name: initialData.label, endpoint: `${endpoint}/${initialData.id}`, inUse: t('inUse'), redirectTo: list } : undefined} />
      </form>
    </Form>
  );
}
