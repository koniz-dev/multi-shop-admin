import { auth } from '@clerk/nextjs/server';

import prismadb from '@/lib/prismadb';
import { findManagedStore } from '@/lib/store-access';

export async function isPublicStore(storeId: string) {
  if (!/^[a-f\d]{24}$/i.test(storeId)) return false;
  const store = await prismadb.store.findUnique({
    where: { id: storeId },
    select: { status: true },
  });

  // Existing shops have no publication state and keep their public API.
  return !!store && (store.status === null || store.status === 'PUBLISHED');
}

export async function canReadStoreVariant(storeId: string) {
  if (await isPublicStore(storeId)) return true;
  const { userId } = await auth();
  return !!userId && !!(await findManagedStore(userId, storeId));
}
