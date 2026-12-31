import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import prismadb from '@/lib/prismadb';
import { requireViewableStore } from '@/lib/store-access';
import { BillboardForm } from './components/billboard-form';

export default async function BillboardPage({ params }: { params: Promise<{ storeId: string; billboardId: string }> }) {
  const { storeId, billboardId } = await params;
  await requireViewableStore(storeId);
  const billboard = billboardId === 'new' ? null : await prismadb.billboard.findUnique({
    where: { id: billboardId, storeId },
    select: { id: true, label: true, imageUrl: true },
  });
  if (billboardId !== 'new' && !billboard) notFound();
  const t = await getTranslations('billboards');
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title={billboard?.label ?? t('add')} description={t('formDescription')} back={{ href: `/${storeId}/billboards`, label: t('title') }} />
      <BillboardForm storeId={storeId} initialData={billboard} />
    </div>
  );
}
