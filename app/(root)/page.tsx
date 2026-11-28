import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';

import prismadb from '@/lib/prismadb';
import { manageableStores } from '@/lib/store-access';

export default async function SetupPage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const store = await prismadb.store.findFirst({
    where: manageableStores(userId),
    select: { id: true },
  });
  redirect(store ? `/${store.id}` : '/requests');
}
