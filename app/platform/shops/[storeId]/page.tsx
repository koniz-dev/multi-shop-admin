import { notFound } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';

import { GrantForm } from '@/components/api-key-forms';
import { ApiKeyList } from '@/components/api-key-list';
import { PageHeader } from '@/components/page-header';
import { Section } from '@/components/section';
import { StatusBadge, shopTone } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { apiKeyId } from '@/lib/api-key-actions';
import { requirePlatformAdmin } from '@/lib/platform-access';
import prismadb from '@/lib/prismadb';
import { storefrontOrigin } from '@/lib/storefront-config';
import { createGrant, managePlatformKey, setShopSuspended } from '../actions';
import { ShopStatusForm } from './shop-status-form';

export default async function PlatformShopKeys({ params }: { params: Promise<{ storeId: string }> }) {
  await requirePlatformAdmin();
  const { storeId } = await params;
  if (!apiKeyId.safeParse(storeId).success) notFound();

  const [t, format, shop, events] = await Promise.all([
    getTranslations('platform'),
    getFormatter(),
    prismadb.store.findUnique({
      where: { id: storeId },
      select: {
        name: true, status: true, createdAt: true,
        workspace: { select: { name: true } },
        storefront: { select: { slug: true, pilotRoute: true } },
        _count: { select: { products: true, orders: true } },
      },
    }),
    prismadb.apiKeyAudit.findMany({
      where: { grant: { storeId } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 50,
      select: { id: true, event: true, actorId: true, createdAt: true, grant: { select: { label: true } } },
    }),
  ]);
  if (!shop) notFound();
  const suspended = shop.status === 'SUSPENDED';
  const status = shop.status ?? 'LEGACY';
  const origin = storefrontOrigin();
  const facts = [
    [t('workspace'), shop.workspace?.name ?? '—'],
    [t('address'), shop.storefront ? `/s/${shop.storefront.slug}` : t('noAddress')],
    [t('productCount'), format.number(shop._count.products)],
    [t('orderCount'), format.number(shop._count.orders)],
    [t('createdAt'), format.dateTime(shop.createdAt, { dateStyle: 'medium' })],
    [t('shopId'), storeId],
  ];
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title={shop.name} back={{ href: '/platform/shops', label: t('shops') }}
        badge={<StatusBadge tone={shopTone[status]}>{t(`shopStatuses.${status}`)}</StatusBadge>}>
        {origin && shop.storefront && shop.status === 'PUBLISHED' && shop.storefront.pilotRoute !== 'LEGACY' && (
          <Button asChild variant="outline"><a href={`${origin}/s/${shop.storefront.slug}`} target="_blank" rel="noreferrer">{t('viewStorefront')}<ExternalLink /></a></Button>
        )}
      </PageHeader>
      <Section title={t('shopInfo')}>
        <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {facts.map(([term, value]) => (
            <div key={term} className="min-w-0"><dt className="text-muted-foreground">{term}</dt><dd className="mt-0.5 font-medium [overflow-wrap:anywhere]">{value}</dd></div>
          ))}
        </dl>
      </Section>
      <Section title={t('access')} description={t(suspended ? 'suspendedHint' : 'suspendHint')}>
        <ShopStatusForm key={String(suspended)} name={shop.name} action={setShopSuspended.bind(null, storeId, !suspended)} suspended={suspended} />
      </Section>
      <Section title={t('grantTitle')} description={t('grantHint')}>
        <GrantForm action={createGrant.bind(null, storeId)} />
      </Section>
      <section className="space-y-3">
        <h2 className="font-semibold">{t('grants')}</h2>
        <ApiKeyList storeId={storeId} action={managePlatformKey.bind(null, storeId)} />
      </section>
      <Section title={t('audit')}>
        {events.length === 0 ? <p className="text-sm text-muted-foreground">{t('noAudit')}</p> : (
          <ul className="-my-3 divide-y text-sm">
            {events.map((event) => (
              <li key={event.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3">
                <div className="min-w-0">
                  <p className="font-medium [overflow-wrap:anywhere]">{t(`events.${event.event}`)} · {event.grant.label}</p>
                  <p className="break-all font-mono text-xs text-muted-foreground">{event.actorId}</p>
                </div>
                <time dateTime={event.createdAt.toISOString()} className="text-muted-foreground">{format.dateTime(event.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}</time>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
