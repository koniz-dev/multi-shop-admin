import type { ReactNode } from 'react';
import { ClipboardList, LayoutDashboard, Store } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Brand } from '@/components/brand';
import { HeaderActions } from '@/components/header-actions';
import { Shell } from '@/components/shell';
import { requirePlatformAdmin } from '@/lib/platform-access';
import prismadb from '@/lib/prismadb';

export async function generateMetadata() {
  const t = await getTranslations('platform');
  return { title: { default: t('title'), template: `%s · ${t('title')}` } };
}

export default async function PlatformLayout({ children }: { children: ReactNode }) {
  await requirePlatformAdmin();
  const [t, pending] = await Promise.all([
    getTranslations('platform'),
    prismadb.accessRequest.count({ where: { status: 'PENDING' } }),
  ]);
  return (
    <Shell brand={<Brand />} actions={<HeaderActions />} groups={[
      { label: t('title'), items: [
        { href: '/platform', match: '/platform/requests', label: t('requests'), icon: <ClipboardList />, badge: pending },
        { href: '/platform/shops', label: t('shops'), icon: <Store /> },
      ] },
      { items: [{ href: '/', label: t('myShops'), icon: <LayoutDashboard />, exact: true }] },
    ]}>
      {children}
    </Shell>
  );
}
