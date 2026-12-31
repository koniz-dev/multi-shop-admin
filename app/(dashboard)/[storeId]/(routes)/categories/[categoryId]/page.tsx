import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Images } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import prismadb from '@/lib/prismadb';
import { requireViewableStore } from '@/lib/store-access';
import { CategoryForm } from './components/category-form';

export default async function CategoryPage({ params }: { params: Promise<{ storeId: string; categoryId: string }> }) {
  const { storeId, categoryId } = await params;
  await requireViewableStore(storeId);
  const [t, billboards, category] = await Promise.all([
    getTranslations('categories'),
    prismadb.billboard.findMany({ where: { storeId }, orderBy: { label: 'asc' }, select: { id: true, label: true, imageUrl: true } }),
    categoryId === 'new' ? null : prismadb.category.findUnique({
      where: { id: categoryId, storeId },
      select: { id: true, name: true, billboardId: true },
    }),
  ]);
  if (categoryId !== 'new' && !category) notFound();
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title={category?.name ?? t('add')} description={t('formDescription')} back={{ href: `/${storeId}/categories`, label: t('title') }} />
      {billboards.length === 0 ? (
        <Section>
          <EmptyState icon={<Images />} title={t('needBanner')} description={t('needBannerHint')}>
            <Button asChild><Link href={`/${storeId}/billboards/new`}>{t('createBanner')}</Link></Button>
          </EmptyState>
        </Section>
      ) : <CategoryForm storeId={storeId} initialData={category} billboards={billboards} />}
    </div>
  );
}
