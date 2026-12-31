import Link from 'next/link';
import { Search, Store } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { StatusBadge, shopTone } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiKeyId } from '@/lib/api-key-actions';
import { requirePlatformAdmin } from '@/lib/platform-access';
import prismadb from '@/lib/prismadb';

export async function generateMetadata() {
  return { title: (await getTranslations('platform'))('shops') };
}

export default async function PlatformShops({ searchParams }: {
  searchParams: Promise<{ after?: string; q?: string | string[] }>;
}) {
  await requirePlatformAdmin();
  const params = await searchParams;
  const after = apiKeyId.safeParse(params.after);
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : '';
  const [t, shops] = await Promise.all([
    getTranslations('platform'),
    prismadb.store.findMany({
      where: {
        ...(after.success ? { id: { gt: after.data } } : {}),
        ...(q ? { name: { contains: q, mode: 'insensitive' as const } } : {}),
      },
      orderBy: { id: 'asc' },
      take: 51,
      select: { id: true, name: true, status: true, workspace: { select: { name: true } }, storefront: { select: { slug: true } } },
    }),
  ]);
  const search = q ? `q=${encodeURIComponent(q)}` : '';
  return (
    <div className="space-y-6">
      <PageHeader title={t('shops')} description={t('shopsHint')} />
      <div className="overflow-hidden rounded-xl border bg-card">
        <form className="flex gap-2 border-b p-3" role="search">
          <Input type="search" name="q" defaultValue={q} aria-label={t('searchShops')} placeholder={t('searchShops')} className="sm:max-w-72" />
          <Button type="submit" variant="outline" size="icon" aria-label={t('searchShops')}><Search /></Button>
        </form>
        {shops.length === 0 ? <EmptyState icon={<Store />} title={t(q ? 'noShopMatch' : 'noShops')} /> : (
          <ul className="divide-y">
            {shops.slice(0, 50).map((shop) => (
              <li key={shop.id}>
                <Link href={`/platform/shops/${shop.id}`} className="flex items-center gap-4 p-4 hover:bg-muted">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{shop.name}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {[shop.workspace?.name, shop.storefront && `/s/${shop.storefront.slug}`].filter(Boolean).join(' · ') || t('noAddress')}
                    </span>
                  </span>
                  <StatusBadge tone={shopTone[shop.status ?? 'LEGACY']}>{t(`shopStatuses.${shop.status ?? 'LEGACY'}`)}</StatusBadge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      {(after.success || shops.length > 50) && (
        <nav className="flex justify-end gap-2" aria-label={t('pagination')}>
          {after.success && <Button asChild variant="outline" size="sm"><Link href={`/platform/shops?${search}`}>{t('firstPage')}</Link></Button>}
          {shops.length > 50 && <Button asChild variant="outline" size="sm"><Link href={`/platform/shops?${search}&after=${shops[49].id}`}>{t('next')}</Link></Button>}
        </nav>
      )}
    </div>
  );
}
