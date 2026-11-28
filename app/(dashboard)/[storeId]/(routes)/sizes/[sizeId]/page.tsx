import { notFound } from 'next/navigation';
import { requireManagedStore } from '@/lib/store-access';
import prismadb from '@/lib/prismadb';

import { SizeForm } from './components/size-form';

interface PageProps {
  params: Promise<{ storeId: string; sizeId: string }>;
}

const SizePage = async (props: PageProps) => {
  const { storeId, sizeId } = await props.params;
  await requireManagedStore(storeId);
  const size = sizeId !== 'new'
    ? await prismadb.size.findUnique({ where: { id: sizeId, storeId } })
    : null;
  if (sizeId !== 'new' && !size) notFound();

  return (
    <div className="flex flex-col">
      <div className="flex-1 space-y-4 p-8 pt-6">
        <SizeForm initialData={size} />
      </div>
    </div>
  );
};

export default SizePage;
