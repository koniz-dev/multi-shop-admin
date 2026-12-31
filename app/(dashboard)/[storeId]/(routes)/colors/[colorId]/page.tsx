import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import prismadb from '@/lib/prismadb';
import { requireViewableStore } from '@/lib/store-access';
import { ColorForm } from './components/color-form';

export default async function ColorPage({ params }: { params: Promise<{ storeId: string; colorId: string }> }) {
  const { storeId, colorId } = await params;
  await requireViewableStore(storeId);
  const color = colorId === 'new' ? null : await prismadb.color.findUnique({
    where: { id: colorId, storeId },
    select: { id: true, name: true, value: true },
  });
  if (colorId !== 'new' && !color) notFound();
  const t = await getTranslations('colors');
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title={color?.name ?? t('add')} description={t('formDescription')} back={{ href: `/${storeId}/colors`, label: t('title') }} />
      <ColorForm storeId={storeId} initialData={color} />
    </div>
  );
}
