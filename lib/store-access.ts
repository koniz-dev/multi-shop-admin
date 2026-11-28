import { auth } from '@clerk/nextjs/server';
import { type Prisma, WorkspaceRole } from '@prisma/client';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';

import prismadb from '@/lib/prismadb';

export function workspaceOwner(userId: string): Prisma.WorkspaceMemberWhereInput {
  return { userId, role: WorkspaceRole.OWNER };
}

export function manageableStores(userId: string): Prisma.StoreWhereInput {
  return {
    OR: [
      {
        userId,
        OR: [{ workspaceId: null }, { workspaceId: { isSet: false } }],
      },
      { workspace: { is: { members: { some: workspaceOwner(userId) } } } },
    ],
  };
}

export function findManagedStore(userId: string, storeId: string) {
  if (!/^[a-f\d]{24}$/i.test(storeId)) return null;
  return prismadb.store.findFirst({
    where: { id: storeId, ...manageableStores(userId) },
  });
}

// Layouts and pages can render in parallel, so each page checks access before
// reading shop data. React shares the result within the current render.
export const requireManagedStore = cache(async (storeId: string) => {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const store = await findManagedStore(userId, storeId);
  if (!store) notFound();

  return store;
});
