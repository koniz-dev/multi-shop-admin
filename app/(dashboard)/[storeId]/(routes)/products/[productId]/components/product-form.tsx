'use client';

import axios from 'axios';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

import { FormActions } from '@/components/form-actions';
import { Section } from '@/components/section';
import { Checkbox } from '@/components/ui/checkbox';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useMutation } from '@/hooks/use-mutation';

const statuses = ['active', 'draft', 'archived'] as const;

interface Values {
  name: string;
  description: string;
  categoryId: string;
  status: (typeof statuses)[number];
  isFeatured: boolean;
}

export function ProductForm({ storeId, initialData, categories }: {
  storeId: string;
  initialData: (Values & { id: string }) | null;
  categories: { id: string; name: string }[];
}) {
  const t = useTranslations('products');
  const common = useTranslations('common');
  const v = useTranslations('validation');
  const { pending, run } = useMutation();
  const form = useForm<Values>({
    resolver: zodResolver(z.object({
      name: z.string().trim().min(1, v('required')),
      description: z.string().trim(),
      categoryId: z.string().min(1, v('choose')),
      status: z.enum(statuses),
      isFeatured: z.boolean(),
    })),
    defaultValues: initialData ?? { name: '', description: '', categoryId: '', status: 'active', isFeatured: false },
  });
  const list = `/${storeId}/products`;
  const endpoint = `/api${list}`;

  return (
    <Form {...form}>
      <form
        noValidate
        className="space-y-6"
        onSubmit={form.handleSubmit((data) => initialData
          ? run(() => axios.patch(`${endpoint}/${initialData.id}`, data), { success: common('saved') })
          : run(() => axios.post<{ id: string }>(endpoint, data), {
              success: t('createdNext'),
              // A product cannot be sold until it has a variant.
              redirectTo: ({ id }) => `${list}/${id}/variants/new`,
            }))}
      >
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Section title={t('details')}>
            <div className="space-y-6">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('name')}</FormLabel>
                  <FormControl><Input disabled={pending} placeholder={t('namePlaceholder')} {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('descriptionLabel')}</FormLabel>
                  <FormControl><Textarea rows={6} disabled={pending} placeholder={t('descriptionPlaceholder')} {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
          </Section>
          <Section title={t('display')}>
            <div className="space-y-6">
              <FormField control={form.control} name="status" render={({ field }) => (
                <FormItem>
                  <FormLabel>{common('status')}</FormLabel>
                  <Select disabled={pending} value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger className="w-full"><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      {statuses.map((status) => <SelectItem key={status} value={status}>{t(`statuses.${status}`)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormDescription>{t(`statusHints.${field.value}`)}</FormDescription>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="categoryId" render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('category')}</FormLabel>
                  <Select disabled={pending} value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger className="w-full"><SelectValue placeholder={t('chooseCategory')} /></SelectTrigger></FormControl>
                    <SelectContent>
                      {categories.map((category) => <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="isFeatured" render={({ field }) => (
                <FormItem className="grid-cols-[auto_1fr] items-start gap-x-3 gap-y-1">
                  <FormControl><Checkbox disabled={pending} checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} /></FormControl>
                  <FormLabel>{t('featured')}</FormLabel>
                  <FormDescription className="col-start-2">{t('featuredHint')}</FormDescription>
                </FormItem>
              )} />
            </div>
          </Section>
        </div>
        <FormActions pending={pending} submit={initialData ? common('save') : t('createAction')} cancelHref={list}
          remove={initialData ? { name: initialData.name, endpoint: `${endpoint}/${initialData.id}`, inUse: t('inUse'), redirectTo: list } : undefined} />
      </form>
    </Form>
  );
}
