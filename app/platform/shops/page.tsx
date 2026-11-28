import Link from 'next/link';

import { apiKeyId } from '@/lib/api-key-actions';
import { requirePlatformAdmin } from '@/lib/platform-access';
import prismadb from '@/lib/prismadb';

export default async function PlatformShops({ searchParams }: {
  searchParams: Promise<{ after?: string }>;
}) {
  await requirePlatformAdmin();
  const after = apiKeyId.safeParse((await searchParams).after);
  const shops = await prismadb.store.findMany({
    where: after.success ? { id: { gt: after.data } } : {},
    orderBy: { id: 'asc' },
    take: 51,
    select: { id: true, name: true },
  });
  return (
    <main lang="vi" className="mx-auto max-w-4xl space-y-4 p-6">
      <Link href="/platform" className="underline">Super Admin</Link>
      <h1 className="text-2xl font-bold">Shop và API key</h1>
      {shops.length === 0 ? <p>Không có shop trên trang này.</p> : (
        <ul className="divide-y rounded-md border">
          {shops.slice(0, 50).map((shop) => (
            <li key={shop.id}>
              <Link className="block p-3 hover:bg-muted" href={`/platform/shops/${shop.id}`}>
                <p>{shop.name}</p><p className="font-mono text-sm text-muted-foreground">{shop.id}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <nav className="flex gap-4" aria-label="Phân trang">
        {after.success && <Link href="/platform/shops" className="underline">Trang đầu</Link>}
        {shops.length > 50 && <Link href={`/platform/shops?after=${shops[49].id}`} className="underline">Trang sau</Link>}
      </nav>
    </main>
  );
}
