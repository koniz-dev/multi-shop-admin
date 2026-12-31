import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import prismadb from '@/lib/prismadb';
import { requireViewableStore } from '@/lib/store-access';
import { SizesTable } from './components/table';

export async function generateMetadata() {
  return { title: (await getTranslations('sizes'))('title') };
}

export default async function SizesPage({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  await requireViewableStore(storeId);
  const [t, sizes] = await Promise.all([
    getTranslations('sizes'),
    prismadb.size.findMany({
      where: { storeId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, label: true, guideImageUrl: true, createdAt: true, _count: { select: { variants: true } } },
    }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('description')}>
        <Button asChild><Link href={`/${storeId}/sizes/new`}><Plus />{t('add')}</Link></Button>
      </PageHeader>
      <SizesTable data={sizes.map(({ _count, ...item }) => ({ ...item, variants: _count.variants }))} />
    </div>
  );
}
