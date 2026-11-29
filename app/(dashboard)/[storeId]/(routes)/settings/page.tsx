import Link from 'next/link';

import { requireManagedStore } from '@/lib/store-access';
import prismadb from '@/lib/prismadb';
import { storefrontOrigin } from '@/lib/storefront-config';

import { SettingsForm } from './components/settings-form';
import StorefrontForm from './components/storefront-form';

const SettingsPage = async (props: {
  params: Promise<{ storeId: string }>;
}) => {
  const params = await props.params;
  const store = await requireManagedStore(params.storeId);
  const [config, billboards] = await Promise.all([
    prismadb.storefrontConfig.findUnique({
      where: { storeId: store.id },
      select: { slug: true, billboardId: true, pilotRoute: true },
    }),
    prismadb.billboard.findMany({
      where: { storeId: store.id },
      select: { id: true, label: true },
      orderBy: [{ label: 'asc' }, { id: 'asc' }],
    }),
  ]);

  return (
    <div className="flex flex-col">
      <div className="flex-1 space-y-4 p-8 pt-6">
        <SettingsForm initialData={store} />
        <Link href={`/${store.id}/settings/api-keys`} className="mt-4 inline-block underline">Integration API keys</Link>
        <StorefrontForm
          storeId={store.id}
          status={store.status}
          config={config}
          billboards={billboards}
          storefrontOrigin={storefrontOrigin()}
        />
        <Link href={`/${store.id}/settings/preview`} className="inline-block underline">Preview storefront</Link>
      </div>
    </div>
  );
};

export default SettingsPage;
