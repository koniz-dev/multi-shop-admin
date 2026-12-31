import { headers } from 'next/headers';
import { getTranslations } from 'next-intl/server';

import { ApiKeyList } from '@/components/api-key-list';
import { PageHeader } from '@/components/page-header';
import { Section } from '@/components/section';
import { requireViewableStore } from '@/lib/store-access';
import { ApiReference } from './components/api-reference';
import { manageShopKey } from './actions';

export async function generateMetadata() {
  return { title: (await getTranslations('apiKeys'))('title') };
}

export default async function ShopKeysPage({ params }: { params: Promise<{ storeId: string }> }) {
  const shop = await requireViewableStore((await params).storeId);
  const [t, requestHeaders] = await Promise.all([getTranslations('apiKeys'), headers()]);
  const host = requestHeaders.get('host');
  const origin = process.env.ADMIN_APP_URL?.replace(/\/$/, '')
    || (host ? `${host.startsWith('localhost') ? 'http' : 'https'}://${host}` : '');
  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('description')} />
      <ApiKeyList storeId={shop.id} action={manageShopKey.bind(null, shop.id)} />
      <Section title={t('reference')} description={t('referenceHint')}>
        <ApiReference origin={origin} storeId={shop.id} />
      </Section>
    </div>
  );
}
