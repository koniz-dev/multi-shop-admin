import Navbar from '@/components/navbar';
import { requireManagedStore } from '@/lib/store-access';
import { Fragment } from 'react';

export default async function DashboardLayout(
  props: {
    children: React.ReactNode;
    params: Promise<{ storeId: string }>;
  }
) {
  const params = await props.params;

  const {
    children
  } = props;

  await requireManagedStore(params.storeId);

  return (
    <Fragment>
      <Navbar />
      {children}
    </Fragment>
  );
}
