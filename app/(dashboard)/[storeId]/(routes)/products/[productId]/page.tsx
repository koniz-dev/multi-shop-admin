import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FolderTree, Plus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Section } from '@/components/section';
import { StatusBadge, productTone } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import prismadb from '@/lib/prismadb';
import { requireViewableStore } from '@/lib/store-access';
import { ProductForm } from './components/product-form';
import { VariantsTable } from './components/variants-table';

export default async function ProductPage({ params }: { params: Promise<{ storeId: string; productId: string }> }) {
  const { storeId, productId } = await params;
  await requireViewableStore(storeId);
  const isNew = productId === 'new';
  const [t, variantT, categories, product] = await Promise.all([
    getTranslations('products'),
    getTranslations('variants'),
    prismadb.category.findMany({ where: { storeId }, orderBy: { name: 'asc' }, select: { id: true, name: true } }),
    isNew ? null : prismadb.product.findUnique({
      where: { id: productId, storeId },
      select: {
        id: true, name: true, description: true, categoryId: true, status: true, isFeatured: true,
        variants: {
          where: { color: { storeId }, size: { storeId } },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true, sku: true, price: true, stock: true, status: true,
            size: { select: { label: true } },
            color: { select: { name: true, value: true } },
            images: { orderBy: { id: 'asc' }, take: 1, select: { url: true } },
          },
        },
      },
    }),
  ]);
  if (!isNew && !product) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title={product?.name ?? t('add')}
        description={product ? undefined : t('newDescription')}
        badge={product && <StatusBadge tone={productTone[product.status]}>{t(`statuses.${product.status}`)}</StatusBadge>}
        back={{ href: `/${storeId}/products`, label: t('title') }}
      />
      {categories.length === 0 ? (
        <Section>
          <EmptyState icon={<FolderTree />} title={t('needCategory')} description={t('needCategoryHint')}>
            <Button asChild><Link href={`/${storeId}/categories/new`}>{t('createCategory')}</Link></Button>
          </EmptyState>
        </Section>
      ) : (
        <>
          {product && (
            <section id="variants" className="scroll-mt-20 space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="font-semibold">{variantT('title')}</h2>
                  <p className="text-sm text-muted-foreground">{variantT('description')}</p>
                </div>
                {product.variants.length > 0 && (
                  <Button asChild variant="outline"><Link href={`/${storeId}/products/${product.id}/variants/new`}><Plus />{variantT('add')}</Link></Button>
                )}
              </div>
              <VariantsTable data={product.variants.map(({ images, size, color, ...variant }) => ({
                ...variant, size: size.label, color: color.name, colorValue: color.value, imageUrl: images[0]?.url ?? null,
              }))} />
            </section>
          )}
          <ProductForm key={product?.id ?? 'new'} storeId={storeId} categories={categories}
            initialData={product && {
              id: product.id, name: product.name, description: product.description ?? '',
              categoryId: product.categoryId, status: product.status, isFeatured: product.isFeatured,
            }} />
        </>
      )}
    </div>
  );
}
