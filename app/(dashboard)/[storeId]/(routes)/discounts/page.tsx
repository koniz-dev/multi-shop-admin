import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { discountStatus } from '@/lib/discounts';
import prismadb from '@/lib/prismadb';
import { requireViewableStore } from '@/lib/store-access';
import { DiscountsTable } from './components/table';

export async function generateMetadata() {
  return { title: (await getTranslations('discounts'))('title') };
}

export default async function DiscountsPage({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  await requireViewableStore(storeId);
  const [t, discounts] = await Promise.all([
    getTranslations('discounts'),
    prismadb.discount.findMany({ where: { storeId }, orderBy: { createdAt: 'desc' } }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('description')}>
        <Button asChild><Link href={`/${storeId}/discounts/new`}><Plus />{t('add')}</Link></Button>
      </PageHeader>
      <DiscountsTable data={discounts.map((discount) => ({
        id: discount.id, code: discount.code, kind: discount.kind, value: discount.value, minSubtotal: discount.minSubtotal,
        used: discount.used, maxUses: discount.maxUses, expiresAt: discount.expiresAt, status: discountStatus(discount),
      }))} />
    </div>
  );
}
