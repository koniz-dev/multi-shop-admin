import { notFound } from 'next/navigation';
import { requireManagedStore } from '@/lib/store-access';
import prismadb from '@/lib/prismadb';

import { BillboardForm } from './components/billboard-form';

const BillboardPage = async (
  props: {
    params: Promise<{ storeId: string; billboardId: string }>;
  }
) => {
  const params = await props.params;
  await requireManagedStore(params.storeId);
  let billboard = null;

  if (params.billboardId !== 'new') {
    billboard = await prismadb.billboard.findUnique({
      where: {
        id: params.billboardId,
        storeId: params.storeId,
      },
    });
    if (!billboard) notFound();
  }

  return (
    <div className="flex flex-col">
      <div className="flex-1 space-y-4 p-8 pt-6">
        <BillboardForm initialData={billboard} />
      </div>
    </div>
  );
};

export default BillboardPage;
