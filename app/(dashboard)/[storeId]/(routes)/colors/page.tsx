import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import prismadb from '@/lib/prismadb';
import { requireViewableStore } from '@/lib/store-access';
import { ColorsTable } from './components/table';

export async function generateMetadata() {
  return { title: (await getTranslations('colors'))('title') };
}

export default async function ColorsPage({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  await requireViewableStore(storeId);
  const [t, colors] = await Promise.all([
    getTranslations('colors'),
    prismadb.color.findMany({
      where: { storeId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, value: true, createdAt: true, _count: { select: { variants: true } } },
    }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('description')}>
        <Button asChild><Link href={`/${storeId}/colors/new`}><Plus />{t('add')}</Link></Button>
      </PageHeader>
      <ColorsTable data={colors.map(({ _count, ...item }) => ({ ...item, variants: _count.variants }))} />
    </div>
  );
}
