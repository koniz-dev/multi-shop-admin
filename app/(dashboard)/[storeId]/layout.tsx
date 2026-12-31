import type { Metadata } from 'next';
import { ExternalLink, Eye, FolderTree, Home, Images, KeyRound, Package, Palette, Ruler, Settings, ShoppingCart, Store, TicketPercent } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { HeaderActions } from '@/components/header-actions';
import { ReadOnlyProvider } from '@/components/read-only';
import { Shell } from '@/components/shell';
import StoreSwitcher from '@/components/store-switcher';
import { Button } from '@/components/ui/button';
import prismadb from '@/lib/prismadb';
import { requireViewableStore, viewableStores } from '@/lib/store-access';
import { storefrontOrigin } from '@/lib/storefront-config';
import { auth } from '@clerk/nextjs/server';

interface Props {
  children: React.ReactNode;
  params: Promise<{ storeId: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const store = await requireViewableStore((await params).storeId);
  return { title: { default: store.name, template: `%s · ${store.name}` } };
}

export default async function DashboardLayout({ children, params }: Props) {
  const store = await requireViewableStore((await params).storeId);
  const { userId } = await auth();
  const [t, demoT, stores, config, reviewCount] = await Promise.all([
    getTranslations('nav'),
    getTranslations('demo'),
    prismadb.store.findMany({
      where: viewableStores(userId!),
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      select: { id: true, name: true },
    }),
    prismadb.storefrontConfig.findUnique({ where: { storeId: store.id }, select: { slug: true, pilotRoute: true } }),
    prismadb.order.count({ where: { storeId: store.id, inventoryReview: true } }),
  ]);
  const base = `/${store.id}`;
  const origin = storefrontOrigin();
  const live = origin && config && config.pilotRoute !== 'LEGACY' && store.status === 'PUBLISHED'
    ? `${origin}/s/${config.slug}`
    : null;

  return (
    <Shell
      brand={<StoreSwitcher items={stores} />}
      actions={<HeaderActions readOnly={store.readOnly} />}
      groups={[
        { items: [
          { href: base, label: t('overview'), icon: <Home />, exact: true },
          { href: `${base}/orders`, label: t('orders'), icon: <ShoppingCart />, badge: reviewCount },
        ] },
        { label: t('catalog'), items: [
          { href: `${base}/products`, label: t('products'), icon: <Package /> },
          { href: `${base}/categories`, label: t('categories'), icon: <FolderTree /> },
          { href: `${base}/billboards`, label: t('billboards'), icon: <Images /> },
          { href: `${base}/sizes`, label: t('sizes'), icon: <Ruler /> },
          { href: `${base}/colors`, label: t('colors'), icon: <Palette /> },
        ] },
        { label: t('shop'), items: [
          { href: `${base}/discounts`, label: t('discounts'), icon: <TicketPercent /> },
          { href: `${base}/settings/storefront`, label: t('storefront'), icon: <Store /> },
          { href: `${base}/settings/api-keys`, label: t('apiKeys'), icon: <KeyRound /> },
          { href: `${base}/settings`, label: t('settings'), icon: <Settings />, exact: true },
        ] },
      ]}
      footer={live && (
        <Button asChild variant="outline" className="w-full">
          <a href={live} target="_blank" rel="noreferrer">{t('viewShop')}<ExternalLink /></a>
        </Button>
      )}
    >
      {store.readOnly && (
        <p className="mb-6 flex items-center gap-2.5 rounded-xl border bg-muted px-4 py-3 text-sm">
          <Eye className="size-4 shrink-0 text-muted-foreground" />{demoT('banner')}
        </p>
      )}
      <ReadOnlyProvider value={store.readOnly}>{children}</ReadOnlyProvider>
    </Shell>
  );
}
