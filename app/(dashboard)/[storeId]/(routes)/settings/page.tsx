import { requireManagedStore } from '@/lib/store-access';

import { SettingsForm } from './components/settings-form';

const SettingsPage = async (props: {
  params: Promise<{ storeId: string }>;
}) => {
  const params = await props.params;
  const store = await requireManagedStore(params.storeId);

  return (
    <div className="flex flex-col">
      <div className="flex-1 space-y-4 p-8 pt-6">
        <SettingsForm initialData={store} />
      </div>
    </div>
  );
};

export default SettingsPage;
