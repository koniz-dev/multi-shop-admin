import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { requireViewableStore } from '@/lib/store-access';
import { ShippingForm } from './components/shipping-form';
import { SettingsForm } from './components/settings-form';

export async function generateMetadata() {
  return { title: (await getTranslations('settings'))('title') };
}

export default async function SettingsPage({ params }: { params: Promise<{ storeId: string }> }) {
  const store = await requireViewableStore((await params).storeId);
  const t = await getTranslations('settings');
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title={t('title')} description={t('description')} />
      <SettingsForm store={{ id: store.id, name: store.name }}>
        <ShippingForm storeId={store.id} fee={store.shippingFee ?? 0} freeFrom={store.freeShippingFrom} />
      </SettingsForm>
    </div>
  );
}
