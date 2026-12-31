import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import prismadb from '@/lib/prismadb';
import { requireViewableStore } from '@/lib/store-access';
import { CategoriesTable } from './components/table';

export async function generateMetadata() {
  return { title: (await getTranslations('categories'))('title') };
}

export default async function CategoriesPage({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  await requireViewableStore(storeId);
  const [t, categories] = await Promise.all([
    getTranslations('categories'),
    prismadb.category.findMany({
      where: { storeId, billboard: { storeId } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, createdAt: true, billboard: { select: { label: true, imageUrl: true } }, _count: { select: { products: true } } },
    }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('description')}>
        <Button asChild><Link href={`/${storeId}/categories/new`}><Plus />{t('add')}</Link></Button>
      </PageHeader>
      <CategoriesTable data={categories.map(({ _count, billboard, ...item }) => ({
        ...item, products: _count.products, banner: billboard.label, imageUrl: billboard.imageUrl,
      }))} />
    </div>
  );
}
