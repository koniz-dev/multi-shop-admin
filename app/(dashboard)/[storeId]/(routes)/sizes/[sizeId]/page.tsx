import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import prismadb from '@/lib/prismadb';
import { requireViewableStore } from '@/lib/store-access';
import { SizeForm } from './components/size-form';

export default async function SizePage({ params }: { params: Promise<{ storeId: string; sizeId: string }> }) {
  const { storeId, sizeId } = await params;
  await requireViewableStore(storeId);
  const size = sizeId === 'new' ? null : await prismadb.size.findUnique({
    where: { id: sizeId, storeId },
    select: { id: true, label: true, guideImageUrl: true },
  });
  if (sizeId !== 'new' && !size) notFound();
  const t = await getTranslations('sizes');
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title={size?.label ?? t('add')} description={t('formDescription')} back={{ href: `/${storeId}/sizes`, label: t('title') }} />
      <SizeForm storeId={storeId} initialData={size} />
    </div>
  );
}
