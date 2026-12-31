import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import prismadb from '@/lib/prismadb';
import { requireViewableStore } from '@/lib/store-access';
import { BillboardsTable } from './components/table';

export async function generateMetadata() {
  return { title: (await getTranslations('billboards'))('title') };
}

export default async function BillboardsPage({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  await requireViewableStore(storeId);
  const [t, billboards, storefront] = await Promise.all([
    getTranslations('billboards'),
    prismadb.billboard.findMany({
      where: { storeId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, label: true, imageUrl: true, createdAt: true, categories: { where: { storeId }, select: { name: true } } },
    }),
    prismadb.storefrontConfig.findFirst({ where: { storeId }, select: { billboardId: true } }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('description')}>
        <Button asChild><Link href={`/${storeId}/billboards/new`}><Plus />{t('add')}</Link></Button>
      </PageHeader>
      <BillboardsTable data={billboards.map(({ categories, ...item }) => ({ ...item, usedBy: [...(storefront?.billboardId === item.id ? [t('homePage')] : []), ...categories.map(({ name }) => name)] }))} />
    </div>
  );
}
