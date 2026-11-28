import Link from 'next/link';

import { ApiKeyList } from '@/components/api-key-list';
import { requireManagedStore } from '@/lib/store-access';
import { manageShopKey } from './actions';

export default async function ShopKeysPage({ params }: { params: Promise<{ storeId: string }> }) {
  const shop = await requireManagedStore((await params).storeId);
  return (
    <main lang="vi" className="mx-auto max-w-4xl space-y-4 p-6">
      <Link href={`/${shop.id}/settings`} className="underline">Về cài đặt shop</Link>
      <h1 className="text-2xl font-bold">API key · {shop.name}</h1>
      <p>Phát hành và quản lý key cho các quyền tích hợp Super Admin đã cấp.</p>
      <ApiKeyList storeId={shop.id} action={manageShopKey.bind(null, shop.id)} />
    </main>
  );
}
