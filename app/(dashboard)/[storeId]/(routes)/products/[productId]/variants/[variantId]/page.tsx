import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Palette } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import prismadb from '@/lib/prismadb';
import { requireViewableStore } from '@/lib/store-access';
import { VariantForm } from './components/variant-form';

export default async function VariantPage({ params, searchParams }: {
  params: Promise<{ storeId: string; productId: string; variantId: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const { storeId, productId, variantId } = await params;
  await requireViewableStore(storeId);
  const isNew = variantId === 'new';
  const { from } = await searchParams;
  const sourceId = isNew ? (/^[a-f\d]{24}$/i.test(from ?? '') ? from : undefined) : variantId;

  const [t, product, source, sizes, colors] = await Promise.all([
    getTranslations('variants'),
    prismadb.product.findUnique({
      where: { id: productId, storeId },
      select: { id: true, name: true, variants: { select: { id: true, colorId: true, sizeId: true } } },
    }),
    sourceId ? prismadb.productVariant.findUnique({
      where: { id: sourceId, productId, product: { storeId }, color: { storeId }, size: { storeId } },
      select: {
        id: true, sku: true, price: true, stock: true, status: true, sizeId: true, colorId: true,
        images: { orderBy: { id: 'asc' }, select: { url: true } },
        size: { select: { label: true } }, color: { select: { name: true } },
      },
    }) : null,
    prismadb.size.findMany({ where: { storeId }, orderBy: { createdAt: 'asc' }, select: { id: true, label: true } }),
    prismadb.color.findMany({ where: { storeId }, orderBy: { name: 'asc' }, select: { id: true, name: true, value: true } }),
  ]);
  if (!product || (!isNew && !source)) notFound();

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title={!isNew && source ? `${source.color.name} · ${source.size.label}` : t('add')}
        description={t('formDescription', { product: product.name })}
        back={{ href: `/${storeId}/products/${productId}`, label: product.name }}
      />
      {!sizes.length || !colors.length ? (
        <Section>
          <EmptyState icon={<Palette />} title={t('needOptions')} description={t('needOptionsHint')}>
            <div className="flex flex-wrap justify-center gap-2">
              {!sizes.length && <Button asChild><Link href={`/${storeId}/sizes/new`}>{t('createSize')}</Link></Button>}
              {!colors.length && <Button asChild><Link href={`/${storeId}/colors/new`}>{t('createColor')}</Link></Button>}
            </div>
          </EmptyState>
        </Section>
      ) : (
        <VariantForm
          storeId={storeId}
          product={{ id: product.id, name: product.name }}
          sizes={sizes}
          colors={colors}
          taken={product.variants.filter((variant) => variant.id !== variantId).map(({ colorId, sizeId }) => `${colorId}:${sizeId}`)}
          variant={isNew || !source ? null : { id: source.id, name: `${source.color.name} · ${source.size.label}` }}
          initialValues={source && {
            images: source.images, price: String(source.price), stock: isNew ? '' : String(source.stock), status: source.status,
            colorId: source.colorId, sizeId: isNew ? '' : source.sizeId, sku: isNew ? '' : source.sku ?? '',
          }}
        />
      )}
    </div>
  );
}
