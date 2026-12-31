import Image from 'next/image';
import Link from 'next/link';
import { CheckCircle2, Circle, ExternalLink, Package } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';

import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Section } from '@/components/section';
import { StatusBadge, shopTone } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import prismadb from '@/lib/prismadb';
import { getShopSetup } from '@/lib/shop-setup';
import { requireViewableStore } from '@/lib/store-access';
import { storefrontOrigin } from '@/lib/storefront-config';
import StorefrontForm from './components/storefront-form';

export async function generateMetadata() {
  return { title: (await getTranslations('storefront'))('title') };
}

export default async function StorefrontPage({ params }: { params: Promise<{ storeId: string }> }) {
  const store = await requireViewableStore((await params).storeId);
  const [t, setupT, format, config, billboards, products, steps] = await Promise.all([
    getTranslations('storefront'),
    getTranslations('overview'),
    getFormatter(),
    prismadb.storefrontConfig.findUnique({
      where: { storeId: store.id },
      select: { slug: true, billboardId: true, pilotRoute: true },
    }),
    prismadb.billboard.findMany({
      where: { storeId: store.id },
      select: { id: true, label: true, imageUrl: true },
      orderBy: [{ label: 'asc' }, { id: 'asc' }],
    }),
    prismadb.product.findMany({
      where: { storeId: store.id, status: 'active', isFeatured: true, category: { storeId: store.id } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 6,
      select: {
        id: true, name: true,
        variants: {
          where: { status: 'active', size: { storeId: store.id }, color: { storeId: store.id } },
          orderBy: [{ price: 'asc' }, { id: 'asc' }],
          take: 1,
          select: { price: true, images: { orderBy: { id: 'asc' }, take: 1, select: { url: true } } },
        },
      },
    }),
    getShopSetup(store.id, store.status === 'PUBLISHED'),
  ]);
  const status = store.status ?? 'LEGACY';
  const origin = storefrontOrigin();
  const live = config && store.status === 'PUBLISHED' && config.pilotRoute !== 'LEGACY' && origin
    ? `${origin}/s/${config.slug}` : null;
  const banner = billboards.find((item) => item.id === config?.billboardId);
  const checklist = steps.filter((step) => step.id !== 'publish');

  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('description')}
        badge={<StatusBadge tone={shopTone[status]}>{t(`statuses.${status}`)}</StatusBadge>}>
        {live && <Button asChild variant="outline"><a href={live} target="_blank" rel="noreferrer">{t('open')}<ExternalLink /></a></Button>}
      </PageHeader>
      {store.status === 'SUSPENDED' && <p role="status" className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">{t('suspended')}</p>}
      {config?.pilotRoute === 'LEGACY' && <p role="status" className="rounded-xl border bg-muted p-4 text-sm">{t('legacy')}</p>}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Section title={t('address')}>
            <StorefrontForm storeId={store.id} status={store.status} config={config}
              billboards={billboards.map(({ id, label }) => ({ id, label }))} origin={origin} />
          </Section>
          <Section title={t('checklist')} description={t('checklistHint')}>
            <ul className="space-y-3">
              {checklist.map((step) => (
                <li key={step.id} className="flex items-center gap-3 text-sm">
                  {step.done
                    ? <CheckCircle2 className="size-5 shrink-0 text-success" aria-label={setupT('done')} />
                    : <Circle className="size-5 shrink-0 text-muted-foreground" aria-label={setupT('todo')} />}
                  <span className="flex-1">{setupT(`steps.${step.id}.title`)}</span>
                  {!step.done && <Link href={step.href} className="font-medium text-primary hover:underline">{setupT(`steps.${step.id}.action`)}</Link>}
                </li>
              ))}
            </ul>
          </Section>
        </div>
        <Section title={t('preview')} description={t('previewHint')}>
          <div className="overflow-hidden rounded-lg border">
            <p className="border-b px-4 py-3 font-semibold">{store.name}</p>
            {banner && (
              <div className="relative aspect-[12/5] bg-muted">
                <Image src={banner.imageUrl} alt="" fill sizes="(max-width: 1024px) 100vw, 560px" className="object-cover" />
                <p className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 to-transparent p-4 pt-10 text-lg font-semibold text-white">{banner.label}</p>
              </div>
            )}
            {products.length === 0
              ? <EmptyState icon={<Package />} title={t('noFeatured')} description={t('noFeaturedHint')} />
              : (
                <ul className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3">
                  {products.map((product) => {
                    const variant = product.variants[0];
                    const image = variant?.images[0]?.url;
                    return (
                      <li key={product.id} className="min-w-0 space-y-1.5 text-sm">
                        <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-muted">
                          {image && <Image src={image} alt="" fill sizes="180px" className="object-cover" />}
                        </div>
                        <Link href={`/${store.id}/products/${product.id}`} className="line-clamp-2 font-medium hover:underline">{product.name}</Link>
                        {variant
                          ? <p className="tabular-nums text-muted-foreground">{format.number(variant.price, 'price')}</p>
                          : <p className="text-warning">{t('noVariant')}</p>}
                      </li>
                    );
                  })}
                </ul>
              )}
          </div>
        </Section>
      </div>
    </div>
  );
}
