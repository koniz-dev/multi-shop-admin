import type { Prisma } from '@prisma/client';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import prismadb from '@/lib/prismadb';
import { productWhere, searchWords } from '@/lib/search';
import { requireViewableStore } from '@/lib/store-access';
import { lastPage, pageSize, readTable, type TableParams } from '@/lib/table-query';
import { ProductsTable } from './components/table';

export async function generateMetadata() {
  return { title: (await getTranslations('products'))('title') };
}

const statuses = ['active', 'draft', 'archived'] as const;

export default async function ProductsPage({ params, searchParams }: {
  params: Promise<{ storeId: string }>;
  searchParams: TableParams;
}) {
  const { storeId } = await params;
  await requireViewableStore(storeId);
  const query = await readTable(searchParams, statuses, ['createdAt', 'name', 'status'], 'createdAt');
  const words = searchWords(query.q);
  const categories = words.length ? await prismadb.category.findMany({ where: { storeId }, select: { id: true, name: true } }) : [];
  const base = { storeId, category: { storeId } };
  const where: Prisma.ProductWhereInput = { ...base, ...(query.status ? { status: query.status } : {}), AND: [productWhere(words, categories)] };
  const [t, total, groups] = await Promise.all([
    getTranslations('products'),
    prismadb.product.count({ where }),
    prismadb.product.groupBy({ by: ['status'], where: base, _count: true }),
  ]);
  const page = lastPage(query.page, total);
  const products = await prismadb.product.findMany({
    where,
    // searchText sorts "Áo" next to "Ao".
    orderBy: [{ [query.sort === 'name' ? 'searchText' : query.sort]: query.direction }, { id: 'desc' }],
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: {
      id: true, name: true, status: true, isFeatured: true, createdAt: true,
      category: { select: { name: true } },
      variants: {
        orderBy: { id: 'asc' },
        select: { price: true, stock: true, status: true, images: { orderBy: { id: 'asc' }, take: 1, select: { url: true } } },
      },
    },
  });
  const counts = Object.fromEntries(groups.map((group) => [group.status, group._count]));
  const all = groups.reduce((sum, group) => sum + group._count, 0);
  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('description')}>
        <Button asChild><Link href={`/${storeId}/products/new`}><Plus />{t('add')}</Link></Button>
      </PageHeader>
      <ProductsTable state={{ ...query, page, pageSize, total, counts: { ...counts, all } }} data={products.map(({ category, variants, ...product }) => {
        const active = variants.filter((variant) => variant.status === 'active');
        const prices = active.map((variant) => variant.price);
        return {
          ...product,
          category: category.name,
          imageUrl: variants.find((variant) => variant.images.length)?.images[0].url ?? null,
          variants: variants.length,
          stock: active.reduce((sum, variant) => sum + variant.stock, 0),
          minPrice: prices.length ? Math.min(...prices) : null,
          maxPrice: prices.length ? Math.max(...prices) : null,
        };
      })} />
    </div>
  );
}
