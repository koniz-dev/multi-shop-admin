import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { timeZone } from '@/i18n/config';
import prismadb from '@/lib/prismadb';
import { requireViewableStore } from '@/lib/store-access';
import { DiscountForm } from './components/discount-form';

const day = new Intl.DateTimeFormat('en-CA', { timeZone });

export default async function DiscountPage({ params }: { params: Promise<{ storeId: string; discountId: string }> }) {
  const { storeId, discountId } = await params;
  await requireViewableStore(storeId);
  const isNew = discountId === 'new';
  if (!isNew && !/^[a-f\d]{24}$/i.test(discountId)) notFound();
  const discount = isNew ? null : await prismadb.discount.findUnique({ where: { id: discountId, storeId } });
  if (!isNew && !discount) notFound();
  const t = await getTranslations('discounts');
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title={discount?.code ?? t('add')} description={t('formDescription')} back={{ href: `/${storeId}/discounts`, label: t('title') }} />
      <DiscountForm storeId={storeId} initialData={discount && {
        id: discount.id, code: discount.code, kind: discount.kind, value: discount.value, minSubtotal: discount.minSubtotal,
        maxUses: discount.maxUses, expiresOn: discount.expiresAt ? day.format(discount.expiresAt) : '', active: discount.active,
      }} />
    </div>
  );
}
