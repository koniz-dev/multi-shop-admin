'use client';

import axios from 'axios';
import { zodResolver } from '@hookform/resolvers/zod';
import { Wand2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import * as z from 'zod';

import { FormActions } from '@/components/form-actions';
import { Section } from '@/components/section';
import { Swatch } from '@/components/swatch';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import ImageUpload from '@/components/ui/image-upload';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useMutation } from '@/hooks/use-mutation';

const statuses = ['active', 'disabled', 'discontinued'] as const;

interface Values {
  images: { url: string }[];
  sku: string;
  price: string;
  stock: string;
  sizeId: string;
  colorId: string;
  status: (typeof statuses)[number];
}

const skuPart = (value: string) =>
  value.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/gi, 'd').toUpperCase().replace(/[^A-Z\d]+/g, '-').replace(/^-|-$/g, '');

export function VariantForm({ storeId, product, variant, initialValues, sizes, colors, taken }: {
  storeId: string;
  product: { id: string; name: string };
  variant: { id: string; name: string } | null;
  initialValues: Values | null;
  sizes: { id: string; label: string }[];
  colors: { id: string; name: string; value: string }[];
  taken: string[];
}) {
  const t = useTranslations('variants');
  const common = useTranslations('common');
  const v = useTranslations('validation');
  const { pending, run } = useMutation();
  const form = useForm<Values>({
    resolver: zodResolver(z.object({
      images: z.array(z.object({ url: z.string().url() })).min(1, v('image')),
      // The database allows only one variant without a SKU, so every variant needs one.
      sku: z.string().trim().min(1, v('required')).max(80, v('max', { count: 80 })),
      price: z.string().trim().regex(/^\d{1,6}(?:\.\d{1,2})?$/, v('price')),
      stock: z.string().trim().regex(/^\d{1,7}$/, v('wholeNumber')),
      sizeId: z.string().min(1, v('choose')),
      colorId: z.string().min(1, v('choose')),
      status: z.enum(statuses),
    }).refine(({ colorId, sizeId }) => !colorId || !sizeId || !taken.includes(`${colorId}:${sizeId}`), {
      path: ['sizeId'], message: t('duplicateOption'),
    })),
    defaultValues: initialValues ?? { images: [], sku: '', price: '', stock: '', sizeId: '', colorId: '', status: 'active' },
  });
  const [colorId, sizeId] = useWatch({ control: form.control, name: ['colorId', 'sizeId'] });
  const color = colors.find((item) => item.id === colorId);
  const size = sizes.find((item) => item.id === sizeId);
  const productHref = `/${storeId}/products/${product.id}`;
  const endpoint = `/api${productHref}/variants`;

  function suggestSku() {
    if (!color || !size) return;
    const name = skuPart(product.name).slice(0, 30).replace(/-$/, '');
    // SKUs are unique across every shop, so include part of the product ID.
    const sku = [name, skuPart(color.name), skuPart(size.label), product.id.slice(-4).toUpperCase()].filter(Boolean).join('-');
    form.setValue('sku', sku, { shouldValidate: true, shouldDirty: true });
  }

  return (
    <Form {...form}>
      <form
        noValidate
        className="space-y-6"
        onSubmit={form.handleSubmit((values) => {
          const data = { ...values, price: Number(values.price), stock: Number(values.stock) };
          return run(
            () => variant ? axios.patch(`${endpoint}/${variant.id}`, data) : axios.post(endpoint, data),
            { success: common('saved'), conflict: t('conflict'), redirectTo: productHref },
          );
        })}
      >
        <Section title={t('images')} description={t('imagesHint')}>
          <FormField control={form.control} name="images" render={({ field }) => (
            <FormItem>
              <FormLabel className="sr-only">{t('images')}</FormLabel>
              <FormControl>
                <ImageUpload
                  multiple
                  disabled={pending}
                  value={field.value.map(({ url }) => url)}
                  onChange={(url) => form.setValue('images', [...form.getValues('images'), { url }], { shouldValidate: true, shouldDirty: true })}
                  onRemove={(url) => form.setValue('images', form.getValues('images').filter((image) => image.url !== url), { shouldDirty: true })}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )} />
        </Section>
        <Section title={t('option')}>
          <div className="grid gap-6 sm:grid-cols-2">
            <FormField control={form.control} name="colorId" render={({ field }) => (
              <FormItem className="content-start">
                <FormLabel>{t('color')}</FormLabel>
                <Select disabled={pending} value={field.value} onValueChange={field.onChange}>
                  <FormControl><SelectTrigger className="w-full"><SelectValue placeholder={t('chooseColor')} /></SelectTrigger></FormControl>
                  <SelectContent>
                    {colors.map((item) => <SelectItem key={item.id} value={item.id}><Swatch value={item.value} />{item.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="sizeId" render={({ field }) => (
              <FormItem className="content-start">
                <FormLabel>{t('size')}</FormLabel>
                <Select disabled={pending} value={field.value} onValueChange={field.onChange}>
                  <FormControl><SelectTrigger className="w-full"><SelectValue placeholder={t('chooseSize')} /></SelectTrigger></FormControl>
                  <SelectContent>
                    {sizes.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />
          </div>
        </Section>
        <Section title={t('selling')}>
          <div className="grid gap-6 sm:grid-cols-2">
            <FormField control={form.control} name="price" render={({ field }) => (
              <FormItem className="content-start">
                <FormLabel>{t('priceUsd')}</FormLabel>
                <FormControl><Input inputMode="decimal" disabled={pending} placeholder="24.90" {...field} /></FormControl>
                <FormDescription>{t('priceHint')}</FormDescription>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="stock" render={({ field }) => (
              <FormItem className="content-start">
                <FormLabel>{t('stock')}</FormLabel>
                <FormControl><Input inputMode="numeric" disabled={pending} placeholder="20" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="sku" render={({ field }) => (
              <FormItem className="content-start">
                <FormLabel>SKU</FormLabel>
                <div className="flex gap-2">
                  <FormControl><Input disabled={pending} autoComplete="off" className="font-mono" {...field} /></FormControl>
                  <Button type="button" variant="outline" disabled={pending || !color || !size} onClick={suggestSku}><Wand2 />{t('suggest')}</Button>
                </div>
                <FormDescription>{t('skuHint')}</FormDescription>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="status" render={({ field }) => (
              <FormItem className="content-start">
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
          </div>
        </Section>
        <FormActions pending={pending} submit={variant ? common('save') : t('add')} cancelHref={productHref}
          remove={variant ? { name: variant.name, endpoint: `${endpoint}/${variant.id}`, inUse: t('inUse'), redirectTo: productHref } : undefined} />
      </form>
    </Form>
  );
}
