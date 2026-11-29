import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GrantForm } from '@/components/api-key-forms';
import { ApiKeyList } from '@/components/api-key-list';
import { apiKeyId } from '@/lib/api-key-actions';
import { requirePlatformAdmin } from '@/lib/platform-access';
import prismadb from '@/lib/prismadb';
import { createGrant, managePlatformKey, setShopSuspended } from '../actions';
import { ShopStatusForm } from './shop-status-form';

export default async function PlatformShopKeys({ params }: { params: Promise<{ storeId: string }> }) {
  await requirePlatformAdmin();
  const { storeId } = await params;
  if (!apiKeyId.safeParse(storeId).success) notFound();

  const shop = await prismadb.store.findUnique({ where: { id: storeId }, select: { name: true, status: true } });
  if (!shop) notFound();
  const suspended = shop.status === 'SUSPENDED';
  const events = await prismadb.apiKeyAudit.findMany({
    where: { grant: { storeId } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 50,
    select: { id: true, event: true, actorId: true, createdAt: true, grant: { select: { label: true } } },
  });
  const labels = { GRANTED: 'Cấp quyền', ISSUED: 'Phát hành', ROTATED: 'Xoay vòng', REVOKED: 'Thu hồi' };
  return (
    <main lang="vi" className="mx-auto max-w-4xl space-y-5 p-6">
      <Link href="/platform/shops" className="underline">Về danh sách shop</Link>
      <h1 className="break-words text-2xl font-bold">{shop.name}</h1>
      <p>Mã shop <code>{storeId}</code></p>
      <ShopStatusForm key={String(suspended)} action={setShopSuspended.bind(null, storeId, !suspended)} suspended={suspended} />
      <GrantForm action={createGrant.bind(null, storeId)} />
      <ApiKeyList storeId={storeId} action={managePlatformKey.bind(null, storeId)} />
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Nhật ký gần đây</h2>
        {events.length === 0 ? <p>Chưa có thao tác.</p> : (
          <ul className="divide-y rounded-md border">
            {events.map((event) => (
              <li key={event.id} className="break-words p-3 text-sm">
                <p>{labels[event.event]} · {event.grant.label}</p>
                <p>{event.actorId} · {event.createdAt.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
