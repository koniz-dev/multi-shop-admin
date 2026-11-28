import { notFound } from 'next/navigation';
import { requireManagedStore } from '@/lib/store-access';
import prismadb from '@/lib/prismadb';

import { ColorForm } from './components/color-form';

interface PageProps {
  params: Promise<{ storeId: string; colorId: string }>;
}


const ColorPage = async (props: PageProps) => {
  const { storeId, colorId } = await props.params;
  await requireManagedStore(storeId);
  const color = colorId !== 'new'
    ? await prismadb.color.findUnique({ where: { id: colorId, storeId } })
    : null;
  if (colorId !== 'new' && !color) notFound();

  return (
    <div className="flex flex-col">
      <div className="flex-1 space-y-4 p-8 pt-6">
        <ColorForm initialData={color} />
      </div>
    </div>
  );
};

export default ColorPage;
